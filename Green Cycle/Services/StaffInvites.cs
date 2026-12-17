using Green_Cycle.Models;
using System;
using System.Linq;
using System.Security.Cryptography;
using System.Text;

namespace Green_Cycle.Services
{
    public static class StaffInvites
    {
        private static string Digest(string token)
        {
            using (var sha = SHA256.Create())
                return BitConverter.ToString(sha.ComputeHash(Encoding.ASCII.GetBytes(token))).Replace("-", "");
        }

        public static string Issue(ApplicationDbContext db, string issuer, string role)
        {
            if ((role != "Admin" && role != "Collector") ||
                !db.Roles.Any(r => r.Name == "Admin" && r.Users.Any(u => u.UserId == issuer)))
                throw new UnauthorizedAccessException();

            var bytes = new byte[32];
            using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(bytes);
            var token = BitConverter.ToString(bytes).Replace("-", "");
            // Keep existing EF model snapshots compatible with pre-pilot installations.
            db.Database.ExecuteSqlCommand(@"
                IF OBJECT_ID('dbo.GreenCycleInvites','U') IS NULL
                  CREATE TABLE dbo.GreenCycleInvites (
                    Digest char(64) PRIMARY KEY, StaffRole varchar(12) NOT NULL,
                    Issuer nvarchar(128) NOT NULL, Expires datetime2 NOT NULL);
                DELETE FROM dbo.GreenCycleInvites WHERE Expires <= SYSUTCDATETIME();
                INSERT dbo.GreenCycleInvites VALUES (@p0,@p1,@p2,DATEADD(day,7,SYSUTCDATETIME()))",
                Digest(token), role, issuer);
            return token;
        }

        public static string Claim(ApplicationDbContext db, string token)
        {
            if (db.Database.CurrentTransaction == null) throw new InvalidOperationException();
            if (token == null || token.Length != 64 || !token.All(Uri.IsHexDigit)) return null;
            if (db.Database.SqlQuery<int>("SELECT ISNULL(OBJECT_ID('dbo.GreenCycleInvites','U'),0)").Single() == 0) return null;
            return db.Database.SqlQuery<string>(@"
                DELETE i OUTPUT deleted.StaffRole FROM dbo.GreenCycleInvites i
                WHERE Digest=@p0 AND Expires>SYSUTCDATETIME() AND StaffRole IN ('Admin','Collector')
                AND EXISTS (SELECT 1 FROM dbo.AspNetUserRoles ur JOIN dbo.AspNetRoles r ON r.Id=ur.RoleId
                            WHERE ur.UserId=i.Issuer AND r.Name='Admin')", Digest(token)).SingleOrDefault();
        }
    }
}
