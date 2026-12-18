'use strict';
// Translate interface labels only. Form values, names, addresses and messages stay as entered.
const bnLabels={
 'Book again':'আবার বুক করুন','Sign out':'সাইন আউট','Users & roles':'ব্যবহারকারী ও ভূমিকা','Drop-off points':'জমা দেওয়ার স্থান','Daily routes':'দৈনিক রুট',
 'Copy recycling summary':'রিসাইক্লিং সারাংশ কপি করুন','Search by reference, date, area, material or status':'নম্বর, তারিখ, এলাকা, উপাদান বা অবস্থা দিয়ে খুঁজুন',
 'Your slots are full. Choose another day.':'সময় খালি নেই। অন্য দিন বেছে নিন।','Times you already booked are unavailable.':'আগে বুক করা সময় বাদ দেওয়া হয়েছে।',
 'Overview':'সারাংশ','Pickups':'সংগ্রহ','Recycling guide':'রিসাইক্লিং নির্দেশিকা','Rewards':'পুরস্কার','Community':'কমিউনিটি','Support':'সহায়তা',
 'My account':'আমার অ্যাকাউন্ট','Refresh':'আবার দেখুন','Enable desktop alerts':'নোটিফিকেশন চালু করুন','Disable desktop alerts':'নোটিফিকেশন বন্ধ করুন',
 'Resident':'বাসিন্দা','Collector':'সংগ্রাহক','Admin':'প্রশাসক','HOUSEHOLD RECYCLING':'গৃহস্থালি পুনর্ব্যবহার',
 'Turn waste into value.':'বর্জ্য থেকেও আয় করুন।','Schedule a doorstep pickup, earn points and see how much you recycle.':'বাড়ি থেকে বর্জ্য সংগ্রহের সময় ঠিক করুন, পয়েন্ট পান এবং রিসাইক্লিংয়ের হিসাব রাখুন।',
 'Schedule pickup':'সংগ্রহের সময় ঠিক করুন','Check rates':'দর দেখুন','Your pickups':'আপনার সংগ্রহ','View all →':'সব দেখুন →','Monthly goal':'মাসিক লক্ষ্য',
 'Recycled':'রিসাইকেল হয়েছে','Eco points':'ইকো পয়েন্ট','Simulated payouts':'নমুনা পেমেন্ট','Active':'চলমান','All':'সব','Requested':'অনুরোধ করা হয়েছে',
 'Assigned':'দায়িত্ব দেওয়া হয়েছে','En route':'পথে আছেন','Weighed':'ওজন নেওয়া হয়েছে','Disputed':'আপত্তি আছে','Completed':'সম্পন্ন','Cancelled':'বাতিল','Missed':'সংগ্রহ হয়নি',
 'All pickups':'সব সংগ্রহ','Active pickups':'চলমান সংগ্রহ','Completed pickups':'সম্পন্ন সংগ্রহ','Cancelled pickups':'বাতিল সংগ্রহ','No pickups here yet.':'এখনো কোনো সংগ্রহ নেই।',
 'Paper':'কাগজ','Plastic':'প্লাস্টিক','Metal':'ধাতু','Glass':'কাচ','Cardboard':'কার্টন','Textiles':'কাপড়',
 'Material':'উপকরণ','Weight (kg)':'ওজন (কেজি)','Area':'এলাকা','Mobile number':'মোবাইল নম্বর','Pickup address':'সংগ্রহের ঠিকানা','Date · Dhaka':'তারিখ · ঢাকা','Time slot':'সময়',
 'Simulated payout':'নমুনা পেমেন্ট','Request pickup':'সংগ্রহের অনুরোধ করুন','Sample rates. No transfer or wallet login. Approve the measured weight before completion.':'নমুনা দর। টাকা পাঠানো হবে না এবং ওয়ালেট লগইন লাগবে না। শেষ করার আগে ওজন অনুমোদন করুন।',
 'Pickup details':'সংগ্রহের বিবরণ','Pickup receipt':'সংগ্রহের রসিদ','Approve weight':'ওজন অনুমোদন করুন','Dispute weight':'ওজনে আপত্তি জানান','Reschedule':'সময় বদলান','Cancel pickup':'বাতিল করুন',
 'Print / Save PDF':'প্রিন্ট বা পিডিএফ সংরক্ষণ','Calendar reminder':'ক্যালেন্ডার রিমাইন্ডার','Estimate value':'মূল্য হিসাব করুন','Continue to pickup':'সংগ্রহের অনুরোধ করুন',
 'Assign collector':'সংগ্রাহক নিয়োগ করুন','Start pickup':'সংগ্রহ শুরু করুন','Record weight':'ওজন লিখুন','Report missed':'সংগ্রহ হয়নি জানান','Review weight':'ওজন পর্যালোচনা করুন',
 'Save':'সংরক্ষণ','Plan route':'রুট পরিকল্পনা','Monthly report':'মাসিক প্রতিবেদন','Export totals':'হিসাব ডাউনলোড','Rates & inventory':'দর ও মজুত','Dispatch pickups.':'সংগ্রহের দায়িত্ব দিন।','Your collection route.':'আপনার সংগ্রহের রুট।',
 'Events':'ইভেন্ট','Recycling tips':'রিসাইক্লিং পরামর্শ','Top recyclers':'শীর্ষ রিসাইক্লার','Support tickets':'সহায়তার অনুরোধ','Open ticket':'সহায়তা চান','Details':'বিবরণ','Submit':'জমা দিন','Notifications':'নোটিফিকেশন'
};
let bangla=localStorage.getItem('gc-language')==='bn';
function localize(container){
 if(!bangla)return;
 const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
   const node=walker.currentNode,label=node.data.trim();
   if(!Object.hasOwn(bnLabels,label)||node.parentElement.closest('article.record,blockquote,textarea,option:not([value]),[name=Collector],.rank b'))continue;
   if(node.parentElement.matches('p')&&!node.parentElement.closest('.hero'))continue;
   node.data=node.data.replace(label,bnLabels[label]);
 }
}
