using System;
using System.Collections.Generic;
using System.Web.Mvc;

namespace Green_Cycle.Areas.Admin.Controllers
{
    [Authorize(Roles = "Admin")]
    public class DashboardController : Controller
    {
        public ActionResult Index()
        {
            return RedirectToAction("Index", "Cycle", new { area = "" });
        }
    }

    // ViewModels
    public class AdminDashboardVm
    {
        public int TotalPickups { get; set; }
        public int MaterialsDeposits { get; set; }
        public double MaterialsCollectedTons { get; set; }
        public int PointsIssued { get; set; }

        public List<MaterialOverTimeVm> MaterialsOverTime { get; set; }
        public Dictionary<string, int> CollectionByChannel { get; set; }
        public List<ActivityVm> RecentActivities { get; set; }
        public List<IssueVm> Issues { get; set; }
    }

    public class MaterialOverTimeVm
    {
        public string Month { get; set; }
        public int Plastic { get; set; }
        public int Paper { get; set; }
        public int Metal { get; set; }
    }

    public class ActivityVm
    {
        public string Text { get; set; }
        public string TimeAgo { get; set; }
    }

    public class IssueVm
    {
        public int Id { get; set; }
        public string Type { get; set; }
        public string Description { get; set; }
        public string Status { get; set; }
    }
}
