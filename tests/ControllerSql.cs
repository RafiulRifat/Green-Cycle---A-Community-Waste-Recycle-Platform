using System;
using System.Linq;
using System.Security.Claims;
using System.Security.Principal;
using System.Web;
using System.Web.Mvc;
using System.Web.Routing;
using System.Web.Script.Serialization;
using Green_Cycle.Controllers;
using Green_Cycle.Services;
using Green_Cycle.Models;
using Microsoft.AspNet.Identity.EntityFramework;

class ControllerSql
{
    class RequestContext : HttpContextBase
    {
        public override IPrincipal User { get; set; }
    }
    static CycleController As(string uid)
    {
        var c=new CycleController();
        var ctx=new RequestContext{User=new ClaimsPrincipal(new ClaimsIdentity(new[]{
            new Claim(ClaimTypes.NameIdentifier,uid),new Claim(ClaimTypes.Name,uid)},"test"))};
        c.ControllerContext=new ControllerContext(ctx,new RouteData(),c);
        return c;
    }

    static void Execute(string user,Command cmd,bool expect=true)
    {
        using(var c=As(user)){
            var result=(JsonResult)c.Apply(cmd);
            if((result.Data.GetType().GetProperty("ok")!=null)!=expect)
                throw new Exception("Unexpected outcome for "+cmd.Op+" "+result.Data);
        }
    }
    static string Read(string user)
    {
        using(var c=As(user))return new JavaScriptSerializer().Serialize(((JsonResult)c.State()).Data);
    }
    public static void Main()
    {
        if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")throw new Exception("Run on isolated CI databases only");
        using(var db=new ApplicationDbContext()){
            db.Database.Initialize(false);
            foreach(string name in new[]{"Admin","Collector","Resident","Other"}){
                var u=new ApplicationUser{Id=name,UserName=name,FullName=name};
                db.Users.Add(u);
                if(name=="Admin"||name=="Collector"){
                    var r=new IdentityRole(name);
                    db.Roles.Add(r);
                    u.Roles.Add(new IdentityUserRole{RoleId=r.Id,UserId=u.Id});
                }
            }
            db.SaveChanges();
            try { StaffInvites.Issue(db,"Resident","Admin"); throw new Exception("Unauthorized invitation"); }
            catch(UnauthorizedAccessException) { }
            foreach(var role in new[]{"Collector","Admin"}){
                var token=StaffInvites.Issue(db,"Admin",role);
                using(var tx=db.Database.BeginTransaction()){
                    if(StaffInvites.Claim(db,token)!=role)throw new Exception("Wrong staff role");
                    tx.Rollback();
                }
                using(var tx=db.Database.BeginTransaction()){
                    if(StaffInvites.Claim(db,token)!=role || StaffInvites.Claim(db,token)!=null)
                        throw new Exception("Invite rollback or replay");
                    tx.Commit();
                }
            }
        }
        var cmd=new Command{Op="book",Area="Uttara",Address="Tester Street",Phone="01700000000",
            Day=Cycle.Now.AddDays(1).ToString("yyyy-MM-dd"),Slot=Cycle.Slots[1],Method="bKash",Material="Metal",Kg="6.5"};
        Execute("Admin",cmd,false);Execute("Collector",cmd,false);
        Execute("Resident",cmd);
        Execute("Resident",cmd,false);
        var price=new Command{Op="rate",Material="Metal",Text="53"};
        Execute("Resident",price,false);Execute("Admin",price);
        using(var snapshot=new CycleDb())
            if(snapshot.Pickups.Single(x=>x.Owner=="Resident").Rate!=40)throw new Exception("Rate snapshot");
        Execute("Admin",new Command{Op="capacity",Text="1"});
        cmd.Address="Second house";Execute("Other",cmd);
        using(var snapshot=new CycleDb())
            if(snapshot.Pickups.Single(x=>x.Owner=="Other").Rate!=53)throw new Exception("New rate");
        if(Read("Other").Contains("Tester Street")||Read("Collector").Contains("Tester Street")) throw new Exception("Visibility");
        using(var db=new CycleDb())cmd.Id=db.Pickups.Single(x=>x.Owner=="Resident").Id;
        cmd.Op="assign";cmd.Collector="Collector";
        Execute("Other",cmd,false);Execute("Admin",cmd);
        if(!Read("Collector").Contains("Tester Street"))throw new Exception("Assignment");
        using(var snapshot=new CycleDb()){
            var second=snapshot.Pickups.Single(x=>x.Owner=="Other");
            Execute("Admin",new Command{Id=second.Id,Op="assign",Collector="Collector"},false);
        }
        cmd.Op="start";Execute("Collector",cmd);
        cmd.Op="weigh";Execute("Collector",cmd);
        cmd.Op="accept";Execute("Resident",cmd);Execute("Resident",cmd,false);
        cmd.Op="redeem";cmd.Text="Canvas tote";
        var stock=new Command{Op="stock",Material=cmd.Text,Text="0"};
        Execute("Admin",stock); Execute("Resident",cmd,false);
        stock.Text="1";Execute("Admin",stock);Execute("Resident",cmd);Execute("Resident",cmd,false);
        if(!Read("Resident").Contains("Canvas tote")||Read("Collector").Contains("Tester Street"))throw new Exception("Results");
        using(var reports=new Green_Cycle.Areas.Admin.Controllers.ReportsController()){
            var result=(ViewResult)reports.Index(Cycle.Stamp.Substring(0,7));
            var totals=(System.Collections.Generic.List<Green_Cycle.Areas.Admin.Controllers.MonthlyTotal>)result.Model;
            if(!totals.Any(t=>t.Area=="Uttara" && t.Material=="Metal" && t.Amount>=260m))
                throw new Exception("Monthly report omitted approved collection");
            if(!(reports.Index("2026-13") is HttpStatusCodeResult))throw new Exception("Invalid report month");
        }
        Console.WriteLine("SQL-backed controller lifecycle and role isolation passed");
    }
}
