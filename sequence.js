import {rest, step, capTravel} from "./flacon.js?v=40";

export const duration = 40;
export const neutral = {
  yaw:rest,tilt:.041,cap:0,pump:0,scale:1,dy:0,press:0,
  boxOpacity:0,boxScale:.94,boxAngle:0,boxY:0,flap:0
};

// The bottom stays level as the camera draws back to include the raised cap.
export const fitScale=cap=>1/(1+capTravel*cap/1.5);
export const shift=(cap,scale)=>capTravel*.5*cap*scale;

// The tracks use absolute seconds so seeking in either direction and pausing
// preserve the relationship between the packaging, framing and moving parts.
export function unpack(t,detail=1){
  if(t>=duration)return {...neutral};
  const turn=step(t,.75,5.55);
  const retreat=step(t,2.1,5.75);
  const lid=step(t,4.05,7.36);
  const rise=step(t,6.04,12.36);
  const emerge=step(t,5.84,9.43);
  const settle=step(t,9.43,13.07);
  const closeup=detail*(step(t,12.42,16)-step(t,16.18,20.05));
  const cap=step(t,18.55,23.32)-step(t,33.73,39.35);
  const pump=step(t,23.32,26.99)-step(t,29.58,33.73);
  const yaw=-.91*turn + 1.28*step(t,6.52,13.86)
    -.57*step(t,13.86,18.52)+.62*step(t,18.52,23.98)
    -1.02*step(t,23.98,30.77)+(.60+rest)*step(t,30.77,40);
  const tilt=.026+.094*turn-.081*step(t,7.33,13.88)
    +.104*step(t,19.5,29.17)-.102*step(t,29.17,39.73);
  const scale=(.917-.175*retreat+.258*step(t,8.52,12.98)+.46*closeup)*fitScale(cap);
  const dy=.151*retreat-.224*emerge+.073*settle+shift(cap,scale)+.038*closeup;
  return {...neutral,boxOpacity:1-step(t,9.16,12.07),boxScale:.936-.18*retreat,
    boxY:.151*retreat+1.50*rise,boxAngle:-.91*turn+.33*step(t,6.52,12.07),
    flap:lid,scale,cap,pump,dy,tilt,yaw};
}
