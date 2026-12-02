// 5-second home intro (matrix LND-FE-04, LM-FE-02). Storyboard: docs/home-intro.md.
// This tiny script runs before first paint and only sets an attribute on <html>.
// It plays once per visit: on the home page, when the visitor arrives from
// outside USAM (or typed the address), not on reload, Back/Forward, or a link
// from this site or any USAM site on a subdomain (edu., jobs., kids. ...). Nothing is stored (no cookie, no storage).
// Under reduced motion it never plays.
export const INTRO_ATTR = "data-intro";

export const INTRO_BOOT = `(function(){try{
if(location.pathname!=="/")return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var nav=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];
if(nav&&(nav.type==="reload"||nav.type==="back_forward"))return;
var site=location.hostname.replace(/^www\\./,"");
if(document.referrer){try{var rh=new URL(document.referrer).hostname;if(rh===site||rh==="www."+site||rh.slice(-(site.length+1))==="."+site)return}catch(e){}}
document.documentElement.setAttribute("${"data-intro"}","play");
}catch(e){}})();`;
