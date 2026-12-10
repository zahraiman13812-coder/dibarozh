export type ExpenseInput={id?:unknown;description:string;category:string;amount:number;date:string};
export type Expense={id:string;description:string;category:string;amount:string;expense_date:string};
export function todayJalali():string;
export function jalaliFromIso(iso:unknown):string;
export function isoFromJalali(value:unknown):string|null;
export function validExpense(value:unknown):value is ExpenseInput;
export function summarizeExpenses(rows:Expense[]):{total:bigint;categories:[string,bigint][];months:[string,bigint][]};
