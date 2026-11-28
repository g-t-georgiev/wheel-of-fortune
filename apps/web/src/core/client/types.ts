import type { InitResponseData, SpinResponseData } from '@wheel/shared';

export enum RequestType {
  Default,
  Spin,
  Reset,
}

export interface InitRequestData {}
export interface SpinRequestData {}
export interface ResetRequestData {}

interface Protocol {
  [RequestType.Default]: {
    req: InitRequestData;
    res: InitResponseData;
  };
  [RequestType.Spin]: {
    req: SpinRequestData;
    res: SpinResponseData;
  };
  [RequestType.Reset]: {
    req: ResetRequestData;
    res: InitResponseData;
  };
}

export type RoundRequestData<T extends RequestType> = Protocol[T]['req'];
export type RoundResponseData<T extends RequestType> = Protocol[T]['res'];
