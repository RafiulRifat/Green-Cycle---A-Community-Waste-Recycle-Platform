using System;
using System.Linq;
using System.Globalization;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Data.Entity;

namespace Green_Cycle.Services
{
    // Separate schema so an existing Identity or machine database is never recreated.
    public class CycleDb : DbContext
    {
        public CycleDb() : base(Green_Cycle.App_Start.HostedDatabase.Connection("name=CycleOperations")) { }
        public DbSet<Pickup> Pickups { get; set; }
        public DbSet<Entry> Entries { get; set; }
        public DbSet<Change> Changes { get; set; }
    }

    public class Pickup
    {
        [Key, MaxLength(32)] public string Id { get; set; }
        [Required,MaxLength(128)] public string Owner { get; set; }
        [MaxLength(128)] public string Collector { get; set; }
        public string CollectorName { get; set; }
        public string Area { get; set; }
        public string Address { get; set; }
        public string Phone { get; set; }
        public string Day { get; set; }
        public string Slot { get; set; }
        public string Material { get; set; }
        public decimal Rate { get; set; }
        public decimal Kg { get; set; }
        public decimal Actual { get; set; }
        public string Method { get; set; }
        [ConcurrencyCheck] public string Status { get; set; }
        public string Problem { get; set; }
        public string Closed { get; set; }
    }

    public class Change
    {
        public int Id { get; set; }
        [MaxLength(32)] public string PickupId { get; set; }
        public string State { get; set; }
        public string Time { get; set; }
    }

    // Community and support records share an author, a state and an optional parent.
    public class Entry
    {
        [Key,MaxLength(32)] public string Id { get; set; }
        [MaxLength(128)] public string Owner { get; set; }
        public string Kind { get; set; }
        public string Text { get; set; }
        public string Day { get; set; }
        public string Parent { get; set; }
        public int Cost { get; set; }
        [ConcurrencyCheck] public string Status { get; set; }
        public string Reply { get; set; }
    }

    public class Command
    {
        public string Op { get; set; }
        public string Id { get; set; }
        public string Day { get; set; }
        public string Slot { get; set; }
        public string Area { get; set; }
        public string Address { get; set; }
        public string Phone { get; set; }
        public string Collector { get; set; }
        public string Material { get; set; }
        public string Kg { get; set; }
        public string Method { get; set; }
        public string Text { get; set; }
    }

    public class RuleError : Exception { public RuleError(string msg) : base(msg) {} }
    public static class Cycle
    {
        public static readonly Dictionary<string,int> Rates = new Dictionary<string,int> {
            {"Paper",15},{"Plastic",25},{"Metal",40},{"Glass",5},{"Cardboard",12},{"Textiles",10}
        };
        public static Dictionary<string,int> CurrentRates(CycleDb db)
        {
            var rates = new Dictionary<string,int>(Rates);
            foreach (var item in db.Entries.AsNoTracking().Where(x=>x.Kind=="rate"))
                if (item.Text!=null && rates.ContainsKey(item.Text)) rates[item.Text]=item.Cost;
            return rates;
        }
        public static readonly Dictionary<string,int> Rewards = new Dictionary<string,int> {
            {"Canvas tote",50},{"Steel bottle",100},{"Compost kit",150}
        };
        public static readonly string[] Areas = {"Uttara","Mirpur","Dhanmondi","Gulshan","Banani","Mohammadpur"};
        public static readonly string[] Slots = {"09:00–12:00","12:00–15:00","15:00–18:00"};
        public static DateTime Now => DateTime.UtcNow.AddHours(6);
        public static string Stamp => Now.ToString("yyyy-MM-dd HH:mm",CultureInfo.InvariantCulture);
        public static string Key() => Guid.NewGuid().ToString("N");
        public static void Require(bool ok, string message="Unavailable or no longer permitted. Refresh and try again.")
        { if (!ok) throw new RuleError(message); }

        public static string Clean(string text,int min,int max)
        {
            string value=(text??"").Trim();
            Require(value.Length>=min && value.Length<=max,"Check the length of your entry.");
            return value;
        }

        public static decimal Weight(string value)
        {
            decimal kg;
            Require(decimal.TryParse(value,NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture,out kg)
                && kg>=0.1m && kg<=200m && decimal.Round(kg,2)==kg,"Enter 0.1–200 kg, up to two decimal places.");
            return kg;
        }

        public static string Date(string day)
        {
            DateTime d;
            var today=Now.Date;
            Require(DateTime.TryParseExact(day,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out d)
                && d>today && d<=today.AddDays(30),"Choose one of the next 30 days in Dhaka.");
            return day;
        }

        public static Pickup Book(Command c,string uid)
        {
            Require(Areas.Contains(c.Area),"Outside the pilot service area.");
            Require(c.Material!=null && Rates.ContainsKey(c.Material),"Choose a listed material.");
            Require(c.Method=="bKash" || c.Method=="Nagad","Select bKash or Nagad.");
            Require(System.Text.RegularExpressions.Regex.IsMatch(c.Phone??"", @"\A01[3-9][0-9]{8}\z"),"Use an 11-digit Bangladeshi mobile number.");
            Require(Slots.Contains(c.Slot));
            return new Pickup { Id=Key(), Owner=uid, Area=c.Area, Address=Clean(c.Address,5,150), Phone=c.Phone,
                Day=Date(c.Day), Slot=c.Slot, Material=c.Material, Rate=Rates[c.Material],
                Kg=Weight(c.Kg), Method=c.Method, Status="Requested" };
        }

        public static void Move(Pickup p, Command c, string uid,string role, IDictionary<string,string> collectors)
        {
            Require(p!=null);
            bool owner=p.Owner==uid, admin=role=="Admin", driver=role=="Collector" && p.Collector==uid;
            bool pending=p.Status=="Requested"||p.Status=="Assigned";
            switch(c.Op)
            {
                case "cancel": Require(owner&&pending); p.Status="Cancelled"; break;
                case "reschedule":
                    Require(owner && (pending || p.Status=="Missed") && Slots.Contains(c.Slot));
                    p.Day=Date(c.Day); p.Slot=c.Slot; p.Status="Requested";
                    p.Collector=null; p.CollectorName=null; break;
                case "assign":
                    Require(admin&&pending&&c.Collector!=null&&collectors.ContainsKey(c.Collector)&&c.Collector!=p.Owner);
                    p.Collector=c.Collector; p.CollectorName=collectors[c.Collector]; p.Status="Assigned"; break;
                case "start": Require(driver&&p.Status=="Assigned");p.Status="En route";break;
                case "miss": Require(driver&&p.Status=="En route");p.Problem=Clean(c.Text,3,240);p.Status="Missed";break;
                case "weigh": Require(driver&&p.Status=="En route");p.Actual=Weight(c.Kg);p.Status="Weighed";break;
                case "dispute": Require(owner&&p.Status=="Weighed");p.Problem=Clean(c.Text,3,240);p.Status="Disputed";break;
                case "review": Require(admin&&p.Status=="Disputed");p.Actual=Weight(c.Kg);p.Status="Weighed";break;
                case "accept":
                    Require(owner&&p.Status=="Weighed");p.Status="Completed";p.Closed=Stamp;break;
                default: throw new RuleError("Unknown action.");
            }
        }

        public static int Balance(IEnumerable<Pickup> pickups,IEnumerable<Entry> entries,string uid)
        {
            return pickups.Where(p=>p.Owner==uid&&p.Status=="Completed").Sum(p=>(int)Math.Floor(p.Actual*10))
                -entries.Where(e=>e.Owner==uid&&e.Kind=="redeem"&&e.Status!="Rejected").Sum(e=>e.Cost);
        }
    }
}
