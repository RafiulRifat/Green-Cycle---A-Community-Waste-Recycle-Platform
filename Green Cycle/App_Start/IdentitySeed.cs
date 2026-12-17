using System;
using System.Threading.Tasks;
using Green_Cycle.Models;
using Microsoft.AspNet.Identity;
using Microsoft.AspNet.Identity.EntityFramework;

namespace Green_Cycle.App_Start
{
    public static class IdentitySeed
    {
        public static async Task EnsureRolesAndAdminAsync()
        {
            using (var ctx = ApplicationDbContext.Create())
            {
                var roleManager = new RoleManager<IdentityRole>(new RoleStore<IdentityRole>(ctx));
                var userManager = new UserManager<ApplicationUser>(new UserStore<ApplicationUser>(ctx));

                // Ensure roles exist
                string[] roles = { "Admin", "Collector", "User" };
                foreach (var r in roles)
                {
                    if (!await roleManager.RoleExistsAsync(r))
                        await roleManager.CreateAsync(new IdentityRole(r));
                }

                // Never promote an existing account by email or seed a shared password.
                var adminEmail = Environment.GetEnvironmentVariable("GC_BOOTSTRAP_EMAIL");
                var adminPass = Environment.GetEnvironmentVariable("GC_BOOTSTRAP_PASSWORD");
                if (string.IsNullOrWhiteSpace(adminEmail) || string.IsNullOrWhiteSpace(adminPass)) return;
                if (adminPass.Length < 14) throw new InvalidOperationException("Bootstrap password too short");
                if (await userManager.FindByEmailAsync(adminEmail) != null) return;
                var admin = new ApplicationUser { UserName = adminEmail, Email = adminEmail, FullName = "Administrator" };
                var result = await userManager.CreateAsync(admin, adminPass);
                if (!result.Succeeded) throw new InvalidOperationException(string.Join(", ", result.Errors));
                result = await userManager.AddToRoleAsync(admin.Id, "Admin");
                if (!result.Succeeded) throw new InvalidOperationException(string.Join(", ", result.Errors));
            }
        }
    }
}
