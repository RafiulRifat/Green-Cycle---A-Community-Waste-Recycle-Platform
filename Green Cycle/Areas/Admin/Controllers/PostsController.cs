using System.Web.Mvc;

namespace Green_Cycle.Areas.Admin.Controllers
{
    [Authorize(Roles="Admin")]
    public class PostsController : Controller
    {
        public ActionResult Index() => Redirect(Url.Action("Index","Cycle",new {area=""})+"#community");
    }
}
