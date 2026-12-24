/* Copies the public connection address. The address is not a secret; approval happens after sign-in. */
(function(){'use strict';const button=document.getElementById('copyAddress'),status=document.getElementById('copyStatus'),address=document.getElementById('assistantAddress');if(!button)return;button.hidden=false;
 button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(address.textContent);status.textContent='Copied.';}catch{const range=document.createRange();range.selectNodeContents(address);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);status.textContent='Selected. Copy it from here.';}});
})();
