// Suppress the browser's context menu everywhere, including dynamically added cards and dialogs.
document.addEventListener("contextmenu",event=>event.preventDefault(),{capture:true});
