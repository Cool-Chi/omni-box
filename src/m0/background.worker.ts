onmessage = () => {
  const start = Date.now();
  let last = start;
  let gap = 0;
  let value = 1;
  const timer = setInterval(() => {
    const now = Date.now();
    gap += Math.max(0, now - last - 500);
    last = now;
    for (let i = 0; i < 100000; i++) value = Math.imul(value ^ i, 16777619);
    const done = now - start >= 60000;
    postMessage({ elapsed: now - start, gap, value, done });
    if (done) clearInterval(timer);
  }, 500);
};
export {};
