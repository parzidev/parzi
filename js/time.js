// Saat modülü
const timeModule = (function() {
    // Özel değişkenler
    let timeUpdateInterval;
    let preview = null;
    const istanbulClock = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Istanbul',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    });
    
    // Modül başlatma
    function init() {
        // Sayfa yüklendiğinde saati göster
        updateTime();
        
        // Her saniye saati güncelle
        timeUpdateInterval = setInterval(updateTime, 1000);
        
        return this;
    }
    
    // Saati gerçek zamanlı olarak güncelleme
    function updateTime() {
        const parts = istanbulClock.formatToParts(new Date());
        const hours = parts.find(part => part.type === 'hour').value;
        const minutes = parts.find(part => part.type === 'minute').value;
        const timeElement = document.getElementById('current-time');
        
        if (timeElement) {
            timeElement.textContent = preview ?? `${hours}:${minutes}`;
        }
    }
    
    // Modülü temizleme
    function cleanup() {
        if (timeUpdateInterval) {
            clearInterval(timeUpdateInterval);
        }
    }
    
    // Public API
    return {
        init: init,
        cleanup: cleanup,
        previewTime(time) {
            preview = time;
            updateTime();
        }
    };
    
})();
