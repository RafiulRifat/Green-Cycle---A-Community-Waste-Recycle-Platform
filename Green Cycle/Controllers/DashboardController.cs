using System.Web.Mvc;
namespace Green_Cycle.Controllers
{
    [Authorize]
    public class DashboardController : Controller
    {
        public ActionResult Impact() => Redirect(Url.Action("Index","Cycle") + "#wallet");
    }
}
