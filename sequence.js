import {rest, step} from "./flacon.js?v=25";
export const duration = 25;
export const neutral = {
  yaw:rest,tilt:.041,cap:0,pump:0,scale:1,dy:0,press:0,
  boxOpacity:0,boxScale:.94,boxAngle:0,boxY:0,flap:0
};

// Each track is sampled in seconds, so the exact same shot can be played
// at any refresh rate or scrubbed in either direction.
export function unpack(t){
  if(t>=duration)return {...neutral};
  const turn=step(t,.52,3.8);
  const retreat=step(t,1.52,4.05);
  const lid=step(t,2.77,5.13);
  const rise=step(t,4.16,9.28);
  const emerge=step(t,4.12,6.9);
  const settle=step(t,6.9,9.92);
  const cap=step(t,10.05,13.74)-step(t,21.14,24.73);
  const pump=step(t,13.74,16.58)-step(t,18.64,21.14);
  const yaw=-.91*turn + 1.32*step(t,4.68,11.38)
    -.98*step(t,11.38,18) + (.57+rest)*step(t,18,25);
  const tilt=.026+.094*turn-.081*step(t,5.25,10.4)
    +.104*step(t,11.75,17.33)-.102*step(t,17.33,24.86);
  const scale=(.917-.175*retreat+.258*step(t,6.2,9.83))/(1+.513*cap);
  const dy=.151*retreat-.224*emerge+.073*settle+.385*cap*scale;
  return {...neutral,boxOpacity:1-step(t,6.75,8.85),boxScale:.936-.18*retreat,
    boxY:.151*retreat+1.50*rise,boxAngle:-.91*turn+.33*step(t,4.68,8.85),
    flap:lid,scale,cap,pump,dy,tilt,yaw};
}
