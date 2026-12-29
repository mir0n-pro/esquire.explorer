/*
*  Esquire frameworks (tm)
*  Esquire Explorer
*  Copyright(c) 2001, 2026 mir0n&co www.mir0n.pro
*  mailto:mir0n.the.programmer@gmail.com
*
*  History:
* 04/14/2026 mir0n  KIND_PACCOUNT/KIND_PACCOUNTLNK constants
* 12/14/2026 mir0n  FAMILY_ACCT, the account biz family's name
* 12/28/2026 mir0n  v2.0.7 -- FAMILY_GROUP, the user group biz family's name; KIND_SYSTEM and KIND_ORG
*/
export namespace EsqShellConstants {
  export const CMD_ACCT: string = "acct";
  export const FAMILY_ACCT: string = "acct";
  export const FAMILY_GROUP: string = "ugrp";

  export const KIND_SYSTEM: number = 0;
  export const KIND_ORG:    number = 20;

  export const KIND_PACCOUNT:    number = 54;
  export const KIND_PACCOUNTLNK: number = 55;
}