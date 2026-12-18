using System;
using System.Globalization;
using System.Linq;
using System.Web.Mvc;
using Green_Cycle.Services;

namespace Green_Cycle.Areas.Admin.Controllers
{
    [Authorize(Roles="Admin"), OutputCache(NoStore=true,Duration=0,VaryByParam="*")]
    public class ReportsController : Controller
    {
        public ActionResult Index(string month)
        {
            if (string.IsNullOrEmpty(month)) month=Cycle.Now.ToString("yyyy-MM",CultureInfo.InvariantCulture);
            DateTime day;
            if (!DateTime.TryParseExact(month+"-01","yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out day))
                return new HttpStatusCodeResult(400,"Invalid month");
            ViewBag.Month=month;
            using (var db=new CycleDb()){
                var rows=db.Pickups.Where(p=>p.Status=="Completed" && p.Closed.StartsWith(month+"-"))
                    .GroupBy(p=>new{p.Area,p.Material})
                    .Select(g=>new MonthlyTotal{Area=g.Key.Area,Material=g.Key.Material,Count=g.Count(),
                        Kg=g.Sum(p=>p.Actual),Amount=g.Sum(p=>p.Actual*p.Rate)})
                    .OrderBy(t=>t.Area).ThenBy(t=>t.Material).ToList();
                return View(rows);
            }
        }
    }

    public class MonthlyTotal
    {
        public string Area { get; set; }
        public string Material { get; set; }
        public int Count { get; set; }
        public decimal Kg { get; set; }
        public decimal Amount { get; set; }
    }
}
