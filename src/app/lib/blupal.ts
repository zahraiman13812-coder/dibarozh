// Store amounts are whole tomans. Round half up once, before conversion.
export function bluFee(toman:number){
  return Math.floor((toman*3+50)/100);
}
