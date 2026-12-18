using System.Web.Mvc;

namespace Green_Cycle.Controllers
{
    [Authorize]
    public class NotificationController : Controller
    {
        public ActionResult Index() => Redirect(Url.Action("Index","Cycle",new {area=""})+"#alerts");
    }
}
