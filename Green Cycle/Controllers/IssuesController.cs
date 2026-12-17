using System.Web.Mvc;
namespace Green_Cycle.Controllers
{
    [Authorize]
    public class IssuesController : Controller
    {
        public ActionResult Raise() => Redirect(Url.Action("Index","Cycle") + "#help");
    }
}
