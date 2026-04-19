module.exports = (min = 5000, max = 10000) => {
  return new Promise(resolve => {
    const delayTime = Math.floor(
      Math.random() * (max - min + 1) + min
    );
    setTimeout(resolve, delayTime);
  });
};
