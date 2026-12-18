using System;
using System.Linq;
using System.Data;
using System.Data.Entity;
using System.Web.Mvc;
using System.Collections.Generic;
using Microsoft.AspNet.Identity;
using Green_Cycle.Models;
using Green_Cycle.Services;

namespace Green_Cycle.Controllers
{
    [Authorize,OutputCache(NoStore=true,Duration=0,VaryByParam="*")]
    public class CycleController : Controller
    {
        readonly CycleDb db=new CycleDb();
        readonly ApplicationDbContext identity=new ApplicationDbContext();
        string Me => User.Identity.GetUserId();
        bool InRole(string role) => identity.Roles.Any(r=>r.Name==role && r.Users.Any(u=>u.UserId==Me));
        string Role => InRole("Admin")?"Admin":InRole("Collector")?"Collector":"Resident";

        IDictionary<string,string> Drivers()
        {
            var id=identity.Roles.Where(r=>r.Name=="Collector").Select(r=>r.Id).FirstOrDefault();
            return identity.Users.Where(u=>u.Roles.Any(r=>r.RoleId==id))
                .ToList().ToDictionary(u=>u.Id,u=>u.FullName??"Collector");
        }

        public ActionResult Index(){ return View(); }

        Dictionary<string,int> Rates()
        {
            var result = new Dictionary<string,int>(Cycle.Rates);
            foreach (var setting in db.Entries.AsNoTracking().Where(x=>x.Kind=="rate"))
                result[setting.Text] = setting.Cost;
            return result;
        }

        Dictionary<string,int> Stock()
        {
            var stock = Cycle.Rewards.Keys.ToDictionary(k=>k,k=>10);
            foreach (var item in db.Entries.AsNoTracking().Where(x=>x.Kind=="stock"))
                stock[item.Text] = item.Cost;
            foreach (var order in db.Entries.AsNoTracking().Where(x=>x.Kind=="redeem" && x.Status!="Rejected"))
                stock[order.Text]--;
            return stock;
        }

        int Capacity()
        {
            return db.Entries.Where(x=>x.Kind=="capacity").Select(x=>(int?)x.Cost).SingleOrDefault() ?? 4;
        }

        void Configure(Command c, string me)
        {
            int value;
            Cycle.Require(int.TryParse(c.Text, out value) && value>=0 && value<=10000, "Use a whole number between 0 and 10,000.");
            if (c.Op=="rate") Cycle.Require(c.Material!=null && Cycle.Rates.ContainsKey(c.Material) && value>0);
            if (c.Op=="capacity") {
                Cycle.Require(value>0 && value<=50,"Choose 1 to 50 stops per shift.");
                c.Material="Stops";
            }
            if (c.Op=="stock") {
                Cycle.Require(c.Material!=null && Cycle.Rewards.ContainsKey(c.Material));
                // Administrators enter the remaining stock, excluding existing reservations.
                value += db.Entries.Count(x=>x.Kind=="redeem" && x.Text==c.Material && x.Status!="Rejected");
            }
            var row = db.Entries.SingleOrDefault(x=>x.Kind==c.Op && x.Text==c.Material);
            if (row==null) {
                row = new Entry {Id=Cycle.Key(),Kind=c.Op,Text=c.Material,Status="Configured"};
                db.Entries.Add(row);
            }
            row.Cost=value; row.Owner=me; row.Day=Cycle.Stamp;
        }

        [HttpGet]
        public ActionResult State()
        {
            string me=Me,role=Role;
            bool admin=role=="Admin",driver=role=="Collector";
            var jobs=db.Pickups.AsNoTracking().Where(p=>admin||p.Owner==me||(driver&&p.Collector==me));
            var changes=from c in db.Changes join j in jobs on c.PickupId equals j.Id orderby c.Id select c;
            var entries=db.Entries.AsNoTracking().Where(e=>admin||e.Owner==me||
                ((e.Kind=="post"||e.Kind=="event")&&e.Status=="Published")).ToList();
            foreach(var e in entries) if(!admin && e.Owner!=me) e.Owner=null;
            var ranks=db.Pickups.Where(p=>p.Status=="Completed").GroupBy(p=>p.Owner)
                .Select(g=>new{Owner=g.Key,Kg=g.Sum(p=>p.Actual)}).OrderByDescending(r=>r.Kg)
                .ThenBy(r=>r.Owner).Take(10).ToList().Select((r,i)=>new{Name=r.Owner==me?"You":"Recycler "+(i+1),r.Kg});
            var all=jobs.OrderByDescending(p=>p.Day).ToList();
            foreach(var p in all) if(!admin && p.Owner!=me){
                p.Owner=null;
                if(p.Status=="Completed"||p.Status=="Cancelled"){p.Phone=null; p.Address=null;}
            }
            return Json(new {me,role,name=identity.Users.Where(u=>u.Id==me).Select(u=>u.FullName).FirstOrDefault()??"Member",
                jobs=all,changes=changes.ToList(),entries,ranks,drivers=admin?Drivers():null,rates=Rates(),stock=Stock(),capacity=Capacity(),
                rewards=Cycle.Rewards,slots=Cycle.Slots,areas=Cycle.Areas},JsonRequestBehavior.AllowGet);
        }

        [HttpPost,ValidateAntiForgeryToken]
        public ActionResult Apply(Command c)
        {
            try
            {
                Cycle.Require(ModelState.IsValid && c!=null);
                string me=Me,role=Role;
                using(var tx=db.Database.BeginTransaction(IsolationLevel.Serializable))
                {
                    if(c.Op=="book"){
                        Cycle.Require(role=="Resident","Use a resident account to book.");
                        var p=Cycle.Book(c,me);
                        Available(p);
                        p.Rate=Rates()[p.Material];
                        if(c.Text!=null) Cycle.Require(c.Text==p.Rate.ToString("0",System.Globalization.CultureInfo.InvariantCulture),"Rate changed. Refresh before booking.");
                        db.Pickups.Add(p);
                        Log(p);
                    }else if(c.Op=="rate" || c.Op=="stock" || c.Op=="capacity"){
                        Cycle.Require(role=="Admin");
                        Configure(c,me);
                    }else if(new[]{"cancel","reschedule","assign","start","weigh","miss","accept","dispute","review"}.Contains(c.Op)){
                        var p=db.Pickups.SingleOrDefault(x=>x.Id==c.Id);
                        Cycle.Move(p,c,me,role,c.Op=="assign"&&role=="Admin"?Drivers():null);
                        if(c.Op=="assign"){
                            int count=db.Pickups.Count(x=>x.Id!=p.Id && x.Collector==p.Collector && x.Day==p.Day &&
                                x.Slot==p.Slot && x.Status!="Cancelled" && x.Status!="Missed");
                            Cycle.Require(count<Capacity(),"Collector is at capacity for this slot. Choose another collector.");
                        }
                        if(c.Op=="reschedule") Available(p);
                        Log(p);
                    }else Community(c,me,role=="Admin");
                    db.SaveChanges();
                    tx.Commit();
                }
                return Json(new {ok=true});
            }
            catch(RuleError e){return Json(new {error=e.Message});}
            catch(System.Data.Entity.Infrastructure.DbUpdateConcurrencyException){
                return Json(new {error="Record changed. Refresh the page."});
            }
        }

        void Available(Pickup p)
        {
            Cycle.Require(!db.Pickups.Any(x=>x.Id!=p.Id && x.Owner==p.Owner && x.Day==p.Day &&
              x.Slot==p.Slot && x.Status!="Cancelled" && x.Status!="Missed"),"You already have a pickup in that slot.");
        }
        void Log(Pickup p)
        {
            db.Changes.Add(new Change {PickupId=p.Id,State=p.Status,Time=Cycle.Stamp});
        }
        void Community(Command c,string me,bool admin)
        {
            var e=new Entry{Id=Cycle.Key(),Owner=me,Kind=c.Op,Day=Cycle.Stamp,Status="Pending"};
            switch(c.Op)
            {
                case "event": Cycle.Require(admin); e.Day=Cycle.Date(c.Day);e.Text=Cycle.Clean(c.Text,5,240);e.Status="Published";break;
                case "post": case "ticket": e.Text=Cycle.Clean(c.Text,5,400);break;
                case "join":
                    var item=db.Entries.SingleOrDefault(x=>x.Id==c.Id&&x.Kind=="event"&&x.Status=="Published");
                    Cycle.Require(item!=null&&string.CompareOrdinal(item.Day,Cycle.Stamp.Substring(0,10))>=0);
                    var old=db.Entries.SingleOrDefault(x=>x.Kind=="join"&&x.Owner==me&&x.Parent==c.Id);
                    if(old!=null){db.Entries.Remove(old);return;}
                    e.Parent=c.Id;e.Status="Attending";break;
                case "redeem":
                    Cycle.Require(c.Text!=null&&Cycle.Rewards.ContainsKey(c.Text));
                    Cycle.Require(Stock()[c.Text]>0,"This reward is out of stock.");
                    e.Cost=Cycle.Rewards[c.Text];e.Text=c.Text;
                    Cycle.Require(Cycle.Balance(db.Pickups.Where(x=>x.Owner==me).ToList(),
                        db.Entries.Where(x=>x.Owner==me).ToList(),me)>=e.Cost,"Insufficient points.");break;
                case "approve": case "reject": case "resolve":
                    Cycle.Require(admin);
                    var row=db.Entries.SingleOrDefault(x=>x.Id==c.Id);
                    Cycle.Require(row!=null&&row.Status=="Pending");
                    if(c.Op=="resolve"){
                        Cycle.Require(row.Kind=="ticket");row.Reply=Cycle.Clean(c.Text,3,400);row.Status="Resolved";
                    }else{
                        Cycle.Require(row.Kind=="post"||row.Kind=="redeem");
                        row.Status=c.Op=="reject"?"Rejected":row.Kind=="post"?"Published":"Approved";
                    }
                    return;
                default: throw new RuleError("Unknown action.");
            }
            db.Entries.Add(e);
        }

        protected override void Dispose(bool disposing)
        {
            if(disposing){db.Dispose();identity.Dispose();}
            base.Dispose(disposing);
        }
    }
}
