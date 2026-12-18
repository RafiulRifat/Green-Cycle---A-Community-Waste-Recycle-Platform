using System.Web.Mvc;

namespace Green_Cycle.Areas.Admin.Controllers
{
    [Authorize(Roles="Admin")]
    public class EventsController : Controller
    {
        public ActionResult Index() => Redirect(Url.Action("Index","Cycle",new {area=""})+"#community");
    }
}
