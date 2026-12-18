using System;
using System.Configuration;
using System.Data.Entity;
using System.Data.Entity.Infrastructure;
using System.Data.SqlClient;
using System.Text.RegularExpressions;
using Green_Cycle.Data;
using Green_Cycle.Models;
using Green_Cycle.Services;

namespace Green_Cycle.App_Start
{
    // Opt in only for a dedicated, initially empty SQL Server database.
    internal static class HostedDatabase
    {
        public static bool Enabled => ConfigurationManager.ConnectionStrings["GreenCycleHosted"] != null;
        public static string Connection(string local) => Enabled ? "name=GreenCycleHosted" : local;

        public static void Initialize()
        {
            Database.SetInitializer<ApplicationDbContext>(null);
            Database.SetInitializer<GreenCycleContext>(null);
            Database.SetInitializer<CycleDb>(null);
            using (var sql = new SqlConnection(ConfigurationManager.ConnectionStrings["GreenCycleHosted"].ConnectionString))
            {
                sql.Open();
                using (var tx = sql.BeginTransaction(System.Data.IsolationLevel.Serializable))
                using (var cmd = new SqlCommand("",sql,tx))
                {
                    cmd.CommandText = @"SELECT CASE
                        WHEN OBJECT_ID('dbo.GreenCycleInstall','U') IS NOT NULL THEN 1
                        WHEN EXISTS (SELECT 1 FROM sys.tables WHERE is_ms_shipped=0) THEN 2
                        ELSE 0 END";
                    int status=(int)cmd.ExecuteScalar();
                    if (status==2) throw new InvalidOperationException("A new dedicated Green Cycle database is required.");
                    if (status==0)
                    {
                        Create(cmd,new ApplicationDbContext());
                        Create(cmd,new GreenCycleContext());
                        Create(cmd,new CycleDb());
                        cmd.CommandText="CREATE TABLE dbo.GreenCycleInstall (VersionNumber int NOT NULL); INSERT dbo.GreenCycleInstall VALUES (1)";
                        cmd.ExecuteNonQuery();
                    }
                    tx.Commit();
                }
            }
            using (var db=new GreenCycleContext())
                if (!System.Linq.Queryable.Any(db.ServiceZones)) DbInitializer.Run(db);
            System.Threading.Tasks.Task.Run(IdentitySeed.EnsureRolesAndAdminAsync).GetAwaiter().GetResult();
        }

        private static void Create(SqlCommand command,DbContext db)
        {
            using (db)
            {
                string script=((IObjectContextAdapter)db).ObjectContext.CreateDatabaseScript();
                foreach (string batch in Regex.Split(script,@"(?im)^\s*GO\s*$"))
                {
                    if (String.IsNullOrWhiteSpace(batch)) continue;
                    command.CommandText=batch;
                    command.ExecuteNonQuery();
                }
            }
        }
    }
}
