/* The page's pictures: greyed while they load, in the box their width and height already hold,
   with a button to try again if one does not arrive. */
(() => {
const again = document.currentScript.dataset.again;
for (const img of document.querySelectorAll('img[loading="lazy"]')){
  const done = () => { img.classList.remove('sk'); img.parentElement.querySelector('.img-retry')?.remove(); };
  const failed = () => {
    img.classList.remove('sk');
    if (img.parentElement.querySelector('.img-retry')) return;
    const button = Object.assign(document.createElement('button'), {type:'button', className:'img-retry', textContent:again});
    button.onclick = () => { button.remove(); img.classList.add('sk'); img.src = img.getAttribute('src'); };
    img.after(button);
  };
  img.addEventListener('load', done);
  img.addEventListener('error', failed);
  if (!img.complete) img.classList.add('sk');
  else if (!img.naturalWidth) failed();
}
})();
