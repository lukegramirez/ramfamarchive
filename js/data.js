/* =====================================================================
   RAMIREZ FAMILY TAPES: the data
   This is the only file you need to touch to add footage or people.
   ===================================================================== */

/* Shared database for memories and "who's in it" tags.
   While these are blank, memories and tags are saved only in the
   visitor's own browser. Fill both in to share them with everyone. */
const BACKEND = { url: "", key: "" };

/* Everyone who can be tagged. Add a name here and it shows up everywhere. */
const PEOPLE = [
  "Bennett", "Frankie", "Luke", "Cole",
  "Grandma Ana", "Gma & Gpa Martinez",
  "Uncle Frank", "Aunt Karen", "Kimberly", "Kaitlin", "Ryan", "Rick",
  "Nora", "Diane"
];

/* One line per clip:
     y     year (which tape on the shelf it lives in)
     id    YouTube video id
     t     title
     len   running time, "m:ss" or "h:mm:ss" ("" if unknown)
     who   people in the clip (names from PEOPLE above)
     ch    optional chapters for long reels: [["0:00","Opening"],["12:40","Pool"]]
     shelf "uncut" keeps a clip off the year tapes (the unsorted reel)        */
const CLIPS = [
  { y:1992, id:"qp4DCBebwbs", t:"1992 home videos", len:"54:06", who:[], ch:[] },

  { y:1993, id:"7o8_tLPBwSI", t:"Baby Bennett", len:"8:03", who:["Bennett"] },

  { y:1994, id:"zXtId_x2eHM", t:"Trip with Nora: La Piedad, Uruapan, Tingambato, Guerrero", len:"1:38:19", who:["Nora"], ch:[] },
  { y:1994, id:"ily-Zxvspf0", t:"Pool day with Bennett, backyard with Diane and Frankie", len:"4:33", who:["Bennett","Diane","Frankie"] },
  { y:1994, id:"ddfRmroX52k", t:"Christmas at Frank's house (1994 or 95)", len:"15:37", who:[] },

  { y:1996, id:"iwagC30ina0", t:"Easter", len:"8:52", who:[] },
  { y:1996, id:"SaqYYCNFKYY", t:"1996 home videos, the long reel", len:"1:49:45", who:[], ch:[] },

  { y:1997, id:"jAA7RLmdE4c", t:"Bennett and Frankie's Christmas performance", len:"8:57", who:["Bennett","Frankie"] },
  { y:1997, id:"ywxBPsb70QA", t:"Christmas", len:"15:35", who:[] },
  { y:1997, id:"IXHPu341kc0", t:"Lincoln rock show (1997 or 98)", len:"28:36", who:[] },

  { y:1998, id:"OMIAUCXNtBk", t:"Christmas", len:"5:53", who:[] },

  { y:1999, id:"wur_wDTRUQo", t:"Luke learning to walk", len:"3:00", who:["Luke"] },
  { y:1999, id:"xyprTqT_tnc", t:"Playing in the snow and Nutcracker dances", len:"6:55", who:["Bennett","Frankie"] },
  { y:1999, id:"-SHbMbLGmEM", t:"Frankie's birthday", len:"11:18", who:["Frankie"] },
  { y:1999, id:"-0NKetNr1Tk", t:"Frankie's birthday party", len:"14:00", who:["Frankie"] },
  { y:1999, id:"3GafMprwVRQ", t:"Football hype and backyard dance", len:"2:06", who:["Bennett"] },
  { y:1999, id:"xSHZ3u6cIW8", t:"Broncos game hype, Bennett and Luke playing", len:"4:22", who:["Bennett","Luke"] },
  { y:1999, id:"tYOGaV9jaw8", t:"Bennett soccer", len:"3:37", who:["Bennett"] },
  { y:1999, id:"VYb9KcYZnVk", t:"Bennett soccer, part 2", len:"7:40", who:["Bennett"] },
  { y:1999, id:"rCfxVYKz5XA", t:"Bennett and Frankie wrestling", len:"2:08", who:["Bennett","Frankie"] },
  { y:1999, id:"-GBVVhoEf9Y", t:"Bennett and Frankie playing piano", len:"1:51", who:["Bennett","Frankie"] },
  { y:1999, id:"gClMImnT3MI", t:"Bennett and Frankie's piano recital", len:"3:08", who:["Bennett","Frankie"] },
  { y:1999, id:"sJAvAtXCC9Q", t:"Bennett and Frankie's home performance", len:"22:20", who:["Bennett","Frankie"] },
  { y:1999, id:"g9LJLb_LUkQ", t:"Bennett's Christmas school concert", len:"26:04", who:["Bennett"] },
  { y:1999, id:"ZOwDa4p_nZU", t:"Christmas with cousins", len:"8:32", who:[] },

  { y:2001, id:"8hEVTPRd2b4", t:"Luke's pre-K Christmas performance", len:"7:12", who:["Luke"] },
  { y:2001, id:"a_SUkbiRM9M", t:"Frankie's 8th birthday", len:"1:59", who:["Frankie"] },
  { y:2001, id:"jCU_uzjG0-Y", t:"Frankie's \"Person of the Week\" presentation", len:"6:34", who:["Frankie"] },
  { y:2001, id:"lLdzbEHkm88", t:"More Frankie birthday, and Luke dancing", len:"1:49", who:["Frankie","Luke"] },
  { y:2001, id:"ngaT1jaW9YA", t:"Bennett's Christmas school concert", len:"13:28", who:["Bennett"] },
  { y:2001, id:"YyNQV0cwbx0", t:"Christmas Eve", len:"11:32", who:[] },
  { y:2001, id:"Vvm2w1wTXFQ", t:"Christmas", len:"18:38", who:[] },

  { y:2002, id:"2QEljH7QYxE", t:"Cole, and watching the Winter Olympics", len:"", who:["Cole"], ch:[] },
  { y:2002, id:"ZoScljF_-gg", t:"50th anniversary: shoutouts before the party", len:"", who:["Gma & Gpa Martinez"] },
  { y:2002, id:"7GVOuntWzHA", t:"Gma and Gpa Martinez's 50th anniversary celebration", len:"", who:["Gma & Gpa Martinez"] },

  { y:2003, id:"RL0e5_68Cs8", t:"Luke's church concert", len:"7:56", who:["Luke"] },

  { y:2006, id:"SjUvQopK1lw", t:"Christmas", len:"4:38", who:[] },
  { y:2006, id:"IRxmaOqptlo", t:"Luke: how to make milkshakes", len:"2:56", who:["Luke"] },

  { y:2007, id:"b0EfuT4Ok5o", t:"Luke's swim team", len:"2:27", who:["Luke"] },
  { y:2007, id:"olmV9gPZLv0", t:"Luke sings the Star-Spangled Banner at the talent show", len:"1:27", who:["Luke"] },
  { y:2007, id:"iqMgUrFQ9Pc", t:"Luke sings the national anthem at a basketball game", len:"1:55", who:["Luke"] },
  { y:2007, id:"se-M1Wua_wY", t:"Bennett hurdles, track and field", len:"0:45", who:["Bennett"] },
  { y:2007, id:"7IY_aBCZleE", t:"Frankie's Preston choir concert and accompaniment", len:"8:15", who:["Frankie"] },
  { y:2007, id:"ow8lgCRuXiI", t:"Frankie's orchestra", len:"12:21", who:["Frankie"] },
  { y:2007, id:"OFydlSlTf6U", t:"Cole's Easter song", len:"3:20", who:["Cole"] },
  { y:2007, id:"vnxzmZZlRSY", t:"Cole's church school recital", len:"6:23", who:["Cole"] },
  { y:2007, id:"gK-cW4I-3TA", t:"Christmas", len:"22:43", who:[] },

  { y:2008, id:"3-kTNGPCs-Q", t:"Bennett's baptism", len:"2:58", who:["Bennett"] },
  { y:2008, id:"-gmhzCexY-4", t:"Christmas", len:"", who:[] },
  { y:2008, id:"0EfM8f4fh14", t:"Luke's poetry reading at Zach Elementary", len:"", who:["Luke"] },

  { y:1993, shelf:"uncut", id:"DZB5Vt4_oVc", t:"Park City Xmas party 1993, Bennett 1994, cousins trip 1994", len:"1:20:22", who:["Bennett"], ch:[] }
];
