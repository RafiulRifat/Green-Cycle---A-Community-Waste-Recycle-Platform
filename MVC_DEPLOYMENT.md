# Green Cycle MVC 5 deployment

The Windows release uses .NET Framework 4.7.2, ASP.NET MVC 5, Identity, EF6, Razor and SQL Server. It does not require a Node service, GitHub Pages or a Neon database. The separate Vercel pilot has its own accounts, staff links and history.

## Produce a release

Download the GreenCycle-MVC5-IIS artifact from a successful Green Cycle checks run. Alternatively, in a Visual Studio Developer PowerShell with ASP.NET web build tools, the 4.7.2 targeting pack and NuGet installed, run from the repository root

```powershell
nuget restore "Green Cycle.sln"
./tools/Publish-Mvc.ps1 -Destination "C:\Builds\GreenCycle-Release"
```

Use an empty new path. The package is the IIS application root. Keep the original archive for rollback. Never serve the Git repository or put real credentials in its configuration files.

## Free hosting with one SQL Server database

Use a dedicated, empty SQL Server database. Add a connection string named `GreenCycleHosted` using provider `System.Data.SqlClient` to the deployed Web.config only. Supply the provider connection details privately, including MultipleActiveResultSets=True. This switches all three EF contexts to that database. The first request provisions all models together, then initializes the catalog and Identity roles. The application refuses unrelated populated databases. Back up the database before upgrades. This mode does not run automatic migrations or import data from other installations. Set bootstrap credentials privately through the hosting environment if needed, then remove them. Keep HTTPS enabled.

## Configure Windows with three databases

1. Use IIS with ASP.NET 4.x, static content, an integrated CLR v4 application pool and a valid HTTPS binding. The Identity cookie requires HTTPS. Redirect HTTP to HTTPS at the host.
2. The packaged Web.config uses development LocalDB defaults. Configure three distinct SQL Server connections privately in the deployed copy. DefaultConnection holds Identity and legacy routes, GreenCycleContext holds the catalog and CycleOperations holds household pickups, history and community records.
3. Back up existing data. On a fresh installation, set GC_BOOTSTRAP_EMAIL and GC_BOOTSTRAP_PASSWORD privately in the migration process, using a unique password of at least 14 characters. In Visual Studio Package Manager Console select Green Cycle, target the correct DefaultConnection and run `Update-Database -ConfigurationTypeName Green_Cycle.IdentityMigrations.Configuration`. Remove both variables afterwards. The seed skips existing emails. Rotate any older seeded administrator passwords.
4. The catalog initializes at startup and the operations database on first use. Test database creation rights in staging first. The first staff invitation creates dbo.GreenCycleInvites in the Identity database. A DBA can provision it from Services/StaffInvites.cs first to limit runtime permissions. Keep SQL credentials out of logs.
5. Validate sign-in, the pickup hub, the catalog and legacy routes in staging. Take a database backup before any migration. Restore the previous release and matching backups if a migration must be reversed.

## Staff setup and acceptance

After sign-in, open Manage Profile and save a recovery code privately. Codes expire in 90 days. Issuing another code or changing the password invalidates earlier codes. Configure stable, private ASP.NET machine keys on the host for continuity across instances. Never commit keys. Google sign-in and email or SMS second factors are unavailable without configured providers.

The pickup hub starts with sample rates, ten units per reward and four stops per collector per shift. Administrators can edit these values under Rates & inventory. Changing a rate leaves booked prices intact. The monthly CSV includes material totals without resident names or contact details. Route planning groups active stops by date, shift and area. Directions open Google Maps with the selected address. Desktop notifications require permission and an open overview or pickups page. No continuous GPS tracking or background push service runs.

Sign in as the initial administrator over HTTPS. In Users & Roles choose Collector or Admin, then Generate one-time link. Copy the plain text from the new tab privately. The recipient opens that URL and registers a fresh email. A link expires in seven days and works once. Public signup remains a regular User and appears as Resident in the hub.

In separate sessions, book a pickup as Resident, assign it as Admin, weigh it as Collector and approve it as Resident. Confirm a second approval fails and a second resident cannot see the booking. Verify reward balance and receipt. Use fictional details. bKash and Nagad payouts are simulations.

The CI Windows database checks use isolated LocalDB and synthetic identities. The IIS smoke test checks the published application. A public host, TLS certificate and real dispatch operation are separate deployment steps.
