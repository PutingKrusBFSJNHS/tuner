const mainVideo = document.getElementById('main-video');
const videoTitle = document.getElementById('video-title');
const playlistItems = document.querySelectorAll('.playlist-item');


function changeVideo(item) {
   
    playlistItems.forEach(video => video.classList.remove('active'));
    
   
    item.classList.add('active');
    
    const videoSrc = item.getAttribute('data-src');
    const titleText = item.getAttribute('data-title');
    mainVideo.src = videoSrc;
    videoTitle.innerText = titleText;
   
    mainVideo.load();
    mainVideo.play();
}


playlistItems.forEach(item => {
    item.addEventListener('click', () => {
        changeVideo(item);
    });
});


mainVideo.addEventListener('ended', () => {
    
    let currentIndex = Array.from(playlistItems).findIndex(item => item.classList.contains('active'));
    
    
    let nextIndex = currentIndex + 1;
    
    
    if (nextIndex < playlistItems.length) {
        changeVideo(playlistItems[nextIndex]);
    } else {
       
        changeVideo(playlistItems[0]);
    }
});

const offcanvas = document.getElementById("offcanvas");
const overlay = document.getElementById("overlay");
function openmenu(){
    offcanvas.classList.add("active");
    overlay.classList.add("active")
}function closemenu(){
    offcanvas.classList.remove("active");
    overlay.classList.remove("active")
}

