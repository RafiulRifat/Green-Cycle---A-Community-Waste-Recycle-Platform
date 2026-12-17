using System.Web.Mvc;
namespace Green_Cycle.Controllers
{
    [Authorize]
    public class WalletController : Controller
    {
        public ActionResult Index() => Redirect(Url.Action("Index","Cycle") + "#wallet");
    }
}
