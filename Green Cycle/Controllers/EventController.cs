using System.Web.Mvc;

namespace Green_Cycle.Controllers
{
    [Authorize]
    public class EventController : Controller
    {
        public ActionResult Index() => Redirect(Url.Action("Index","Cycle",new {area=""})+"#community");
    }
}
