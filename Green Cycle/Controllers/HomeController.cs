using System;
using System.Linq;
using System.Data.Entity;
using System.Web.Mvc;
using Green_Cycle.Services;
using Green_Cycle.Models.ViewModels.Home;

namespace Green_Cycle.Controllers
{
    public class HomeController : Controller
    {
        public ActionResult Index()
        {
            using(var db = new CycleDb())
            {
                var completed = db.Pickups.Where(p => p.Status == "Completed");
                var today = Cycle.Stamp.Substring(0,10);
                var published = db.Entries.AsNoTracking().Where(e => e.Status == "Published");
                var model = new HomeIndexViewModel {
                    Rates = Cycle.CurrentRates(db),
                    Pickups = completed.Count(),
                    Kg = completed.Sum(p => (decimal?)p.Actual) ?? 0m,
                    Events = published.Where(e=>e.Kind=="event" && string.Compare(e.Day,today)>=0)
                        .OrderBy(e=>e.Day).Take(3).Select(e=>new Notice{Day=e.Day,Text=e.Text}).ToList(),
                    Tips = published.Where(e=>e.Kind=="post").OrderByDescending(e=>e.Day)
                        .Take(3).Select(e=>new Notice{Day=e.Day,Text=e.Text}).ToList()
                };
                return View(model);
            }
        }

        public ActionResult Privacy() => View();
        public ActionResult Thanks() => RedirectToAction("Index","Cycle");
    }
}
