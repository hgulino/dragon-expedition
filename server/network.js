// The address phones and tablets can reach this PC on: the network card that leads out, not a virtual one.
import os from 'node:os';
import dgram from 'node:dgram';

let mainIp = null;
export const addresses = () =>
  Object.values(nets())
    .flat()
    .filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'))
    .map((i) => i.address);
// Android does not let an app list its network cards
function nets() {
  try {
    return os.networkInterfaces();
  } catch {
    return {};
  }
}
// asks Windows for a route; sends nothing
export function findIp(done) {
  try {
    const s = dgram.createSocket('udp4');
    s.on('error', () => s.close());
    s.connect(53, '192.0.2.1', () => {
      mainIp = s.address().address;
      s.close();
      done();
    });
  } catch {}
}
export const mainAddress = () => (addresses().includes(mainIp) ? mainIp : addresses()[0] || 'localhost');
