'use strict';
document.getElementById('retry').addEventListener('click',()=>location.reload());
function update(){document.getElementById('status').textContent=navigator.onLine?'Connection detected. Tap Try again. · تم رصد اتصال، اضغط للمحاولة.':'No connection detected. · مفيش اتصال حاليًا.';}
window.addEventListener('online',update);window.addEventListener('offline',update);update();
