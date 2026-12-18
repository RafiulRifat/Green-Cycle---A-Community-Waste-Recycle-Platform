# Green Cycle

A household recycling and pickup pilot for Dhaka built with ASP.NET MVC 5, Identity, Entity Framework 6 and SQL Server. The portal uses plain JavaScript and CSS with a local SVG illustration.

[Open the ASP.NET MVC site](https://greencycle-bd.tryasp.net/) · [Standalone simulation](https://rafiulrifat.github.io/Green-Cycle---A-Community-Waste-Recycle-Platform/) · [Source branch](https://github.com/RafiulRifat/Green-Cycle---A-Community-Waste-Recycle-Platform/tree/codex/green-cycle-bd) · [Build checks](https://github.com/RafiulRifat/Green-Cycle---A-Community-Waste-Recycle-Platform/actions/workflows/verify.yml)

## Scheduling in the MVC portal

Search the material guide in English or Bangla, choose a weight and area, then sign in to review the request. Rates come from the dispatch settings. Previously booked times are disabled for the resident. A collector still needs to be assigned by dispatch.

Search Pickups using a receipt reference, area, material, date or status. Book again starts a new request at current rates. Contact details are only filled on request from that resident's own history. Copy recycling summary omits address, mobile, reference and payout details. The full printable receipt includes contact details and should be kept private.

This is a portfolio pilot. Use fictional contact data. No actual collections, payments or reward deliveries take place.

## Windows release

[IIS deployment and staff setup](MVC_DEPLOYMENT.md) · [Windows packages](https://github.com/RafiulRifat/Green-Cycle---A-Community-Waste-Recycle-Platform/actions/workflows/verify.yml)

Use the GreenCycle-MVC5-IIS artifact for the original application. The administrator can issue private one-time setup links under Users & Roles. Sign in over HTTPS. Public registrations receive the regular User role.

## Separate hosted pilot

[Sign in on Vercel](https://green-cycle-bd.vercel.app/) · [Audit and limitations](GREEN_CYCLE_AUDIT.md)

Use fictional details. Public signup creates a Resident. Staff use separate private invitations. Choose different usernames and passwords for each role. Sign out from the profile menu. Shared accounts and dispatch persist on Neon. This pilot has no password recovery. Never use a wallet PIN or send money.

The hosted project is deployed manually from `hosted` with Node 24. Set DATABASE_URL privately for a dedicated PostgreSQL database. Run `npm ci`, `node tools/setup.cjs`, `node tools/stage.cjs` and then `vercel deploy --prod` from the linked project. Restage before each deployment. The Windows-only invitation utility `node tools/invite.cjs` stores single-use links in local AppData and refuses to overwrite an existing file. The smoke script targets this specific pilot and requires its matching database. Keep credentials and staff links outside the repository.

## Try the portfolio demo

The public site uses local browser storage with fictional identities. The role switch is exclusive to the static demo. Changes stay on the same browser and never dispatch a collector. Use sample data only. The profile menu can restore the initial sample records.

1. As Resident, search the guide for a material. Check the estimate for 5 kg of plastic. Choose a pickup day and a time slot.
2. As Admin, assign the request to a collector.
3. As Collector, start the pickup and record an actual weight of 4.5 kg.
4. As Resident, approve the weight or dispute it. An admin can correct a disputed weight for a fresh approval.
5. Print the receipt. At the sample rate of ৳25 per kg this example gives ৳112.50 simulated value and 45 points. Only approved weights count.
6. Request a reward and switch to Admin to review it under Community. Rejection returns the reserved points. Try publishing a recycling tip, joining an event or opening a ticket.

**Payment scope** — bKash and Nagad are simulated payout preferences. The application makes no gateway requests, issues no real transfer IDs and never needs a wallet PIN or OTP. No merchant accounts or payment credentials are configured. Rates, service coverage, reward values and the monthly target are demonstration assumptions.

## Run the application

Use Windows with Visual Studio and its ASP.NET workload, .NET Framework 4.7.2 targeting pack, NuGet, SQL Server LocalDB and IIS Express. Restore dependencies and build the solution.

```powershell
nuget restore "Green Cycle.sln"
msbuild "Green Cycle.sln" /p:Configuration=Release
```

Review the three connection strings in `Green Cycle/Web.config`. Use isolated empty development databases for a fresh setup. Back up existing databases before any migration. The original project has overlapping migration histories. For a new Identity database use **only** the IdentityMigrations configuration in Visual Studio's Package Manager Console, with Green Cycle selected as the default project.

```powershell
Update-Database -ConfigurationTypeName Green_Cycle.IdentityMigrations.Configuration
```

The role seed can provision a new admin when the process has GC_BOOTSTRAP_EMAIL and GC_BOOTSTRAP_PASSWORD set. Use a unique random password of at least 14 characters and a fresh email. Remove those environment variables afterwards. Previously seeded admin credentials must be rotated separately. The seed never promotes an existing email. Grant the Collector role to a separate test user through Users & Roles.

The existing machine catalog uses GreenCycleContext and initializes at application startup. The pickup hub uses a separate CycleOperations database created on first use by EF6. Subsequent schema changes need reviewed migrations. Open the application over HTTPS on the configured IIS Express port, register or sign in, then visit `/Cycle`. Use separate browser profiles for three real accounts. Do not host the repository root as a static website.

## Server boundaries

- `Controllers/CycleController.cs` gets the signed-in ID and checks current roles from Identity. State is filtered for each account. Changes require an authenticated POST with an antiforgery token. Booking, assignment, review and redemption use serializable transactions.
- `Services/Cycle.cs` validates weights, service areas and Dhaka dates. Each request has one material and a rate fixed at booking. Multiple materials require separate slots. Completed pickups and non-rejected reward claims determine available points.
- `Content/cycle/cycle.js` is shared by the portal and demo. The authenticated view uses `/Cycle/State` and `/Cycle/Apply`. The static version loads a separate simulation in `demo.js`.
- `Controllers/CollectorController.cs` retains the earlier daily route system. Its records remain distinct from household pickups in the new dispatch queue.
- Browser reminders use downloadable calendar files. Updates appear in the hub. There is no SMS or background delivery service.

## Verification

Run `node --test tests/demo.test.cjs` using Node 22 or later. The Windows workflow restores dependencies, builds MVC, tests business rules and exercises SQL-backed controller methods using synthetic principals. These tests do not verify the complete IIS sign-in and browser session. The Pages build includes only the files under `Green Cycle/Content/cycle`.

## Before serving real households

Confirm local rates, staffed service areas, identity verification, valid pickup addresses, collector capacity, verified disposal partners and reward inventory. Establish retention and access policies for contact details, review older account and catalog pages, add abuse controls and load tests, and arrange monitored HTTPS and database hosting. The demo has no verified public drop-off directory. No production payment or recycling operation is represented.
