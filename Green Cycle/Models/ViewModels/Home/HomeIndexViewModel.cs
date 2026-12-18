using System.Collections.Generic;

namespace Green_Cycle.Models.ViewModels.Home
{
    public class HomeIndexViewModel
    {
        public Dictionary<string,int> Rates { get; set; }
        public int Pickups { get; set; }
        public decimal Kg { get; set; }
        public List<Notice> Events { get; set; }
        public List<Notice> Tips { get; set; }
    }

    public class Notice
    {
        public string Day { get; set; }
        public string Text { get; set; }
    }
}
