module.exports = (message) => {
    const timestamp = new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
    });
    console.log(`[${timestamp}] ${message}`);
};
