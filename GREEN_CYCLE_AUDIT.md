# Green Cycle · Dhaka pilot review

## Findings at 30225be

The MVC 5 application uses ASP.NET Identity, EF6 and SQL Server. The collector route code in `Green Cycle/Controllers/CollectorController.cs` covered daily routes. The original main branch lacked a complete household request, dispatch, weighing, approval and receipt flow. Some landing content was illustrative. Separate post and profile work on contributor branches was reviewed separately. This release preserves the route and catalog models. It also removes a fixed password from the migration seed. Operators of older installations must rotate existing seeded credentials.

## Product decisions

- [Amar Bin](https://www.amarbin.com/) informed doorstep collection, category selection and household weight summaries.
- [BD Recycle](https://bdrecyle.brtlcenter.com/faq/) informed collector identification and receipts.
- [The Kabadiwala](https://www.thekabadiwala.com/scrap-rates/jaipur/sikar-road) informed the distinction between posted rates, estimates and actual weight. Local rates and areas here are illustrative.
- [Recycle Coach](https://www.recyclecoach.com/) informed sorting guidance and collection reminders. This pilot exports calendar events.
- The only payout choices are simulated bKash and Nagad. No funds move and the application never needs wallet secrets.

## Implementation and evidence

The MVC implementation is in `Green Cycle/Services/Cycle.cs` and `Green Cycle/Controllers/CycleController.cs`. The shared browser interface is in `Green Cycle/Content/cycle`. The [Vercel runtime options](https://vercel.com/docs/functions/runtimes) led to a separate Node API for the hosted pilot. It shares the state transitions in demo.js with the offline demo. Only the API chooses the authenticated role. SQL Server and Neon are independent.

Windows CI covers compilation and SQL controller checks. Browser testing covered role switching, a weight dispute, corrected receipt, rewards, support and community flows on the CV demo. The Vercel smoke test covered three roles, invitation reuse, isolation before assignment, completion, duplicate rejection and session persistence. No end-to-end IIS login test, live wallet transfer, load test or real collector operation was performed.

## Pilot limits

Use fictional records. The hosted service serializes updates to a single JSONB record capped at 1.5 MB. Before expanding, normalize pickups and history, add recovery and account verification, set retention limits, test under concurrent load and provision monitoring. Validate rates, drop-off locations, capacity and collection partners before offering pickups. Bangla category search is available. Full translation, route optimization, GPS tracking, push notifications and payment settlement remain outside this pilot.
