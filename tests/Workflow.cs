using Green_Cycle.Services;
using System;
using System.Collections.Generic;
using System.Linq;

class Workflow
{
    static int tests;
    static void Check(bool ok) { if(!ok)throw new Exception("Check "+tests);tests++; }
    static void Deny(Action a){try{a();}catch(RuleError){tests++;return;}throw new Exception("Expected rejection "+tests);}
    static void Main(string[] args)
    {
        var drivers=new Dictionary<string,string>{{"driver","Test collector"}};
        var c=new Command{ Day=Cycle.Now.AddDays(1).ToString("yyyy-MM-dd"),Area="Uttara",Slot=Cycle.Slots[0],
            Address="Example road",Phone="01700000000",Kg="8.5",Method="Nagad",Material="Paper" };
        var job=Cycle.Book(c,"fixture-resident");
        Check(job.Kg*job.Rate==127.5m);
        c.Method="Unlisted";Deny(()=>Cycle.Book(c,"fixture-resident"));
        c.Method="bKash";Check(Cycle.Book(c,"fixture-resident").Method=="bKash");
        Deny(()=>Cycle.Date(Cycle.Now.ToString("yyyy-MM-dd")));
        foreach(var s in new[]{"0","1.111","201","-1","abc"})Deny(()=>Cycle.Weight(s));
        Action<string,string,string> move=(op,user,role)=>{c.Op=op;Cycle.Move(job,c,user,role,drivers);};
        c.Collector="driver";
        Deny(()=>move("assign","driver","Collector"));
        move("assign","admin","Admin");
        Deny(()=>move("start","other","Collector"));
        move("start","driver","Collector");
        Deny(()=>move("cancel","fixture-resident","Resident"));
        move("weigh","driver","Collector");
        c.Text="Scale differs";move("dispute","fixture-resident","Resident");
        Deny(()=>move("accept","fixture-resident","Resident"));
        c.Kg="8.25";move("review","admin","Admin");
        Deny(()=>move("accept","other","Resident"));
        move("accept","fixture-resident","Resident");
        Deny(()=>move("accept","fixture-resident","Resident"));
        var entries=new[]{new Entry{Kind="redeem",Cost=50,Owner="fixture-resident",Status="Pending"}};
        Check(Cycle.Balance(new[]{job},entries,"fixture-resident")==32);
        entries[0].Status="Rejected";Check(Cycle.Balance(new[]{job},entries,"fixture-resident")==82);
        if(args.Contains("sql")){
            using(var db=new CycleDb()){db.Pickups.Add(job);db.SaveChanges();}
            using(var db=new CycleDb()){Check(db.Pickups.Single(p=>p.Id==job.Id).Actual==8.25m);}
        }
        Console.WriteLine(tests+" workflow checks passed");
    }
}
