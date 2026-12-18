using System;
using System.Collections.Generic;
using System.Linq;
using System.ComponentModel.DataAnnotations;

namespace Green_Cycle.Models.ViewModels.Account
{
    public class ResetPasswordViewModel
    {
        [Required, EmailAddress, StringLength(256)] public string Email { get; set; }
        [Required, StringLength(2048)] public string Code { get; set; }
        [Required, StringLength(128, MinimumLength=12)] public string Password { get; set; }
        [Required, Compare("Password")] public string ConfirmPassword { get; set; }
    }
}