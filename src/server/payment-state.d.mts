export function paymentTransition(current:string,outcome:string):{kind:'conflict'}|{kind:'repeat'|'transition';next:'succeeded'|'failed'|'cancelled'};
