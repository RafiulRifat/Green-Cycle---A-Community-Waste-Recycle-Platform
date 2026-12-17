namespace Green_Cycle.Data.Migrations
{
    using System;
    using System.Data.Entity.Migrations;
    
    public partial class SyncModels : DbMigration
    {
        // Earlier migrations create only Machines, ServiceZones and Materials.
        // Keep this model snapshot without dropping optional legacy history tables.
        // Existing databases that already ran this migration are unchanged.
        public override void Up() { }
        public override void Down() { }
    }
}
