/* eslint-disable @typescript-eslint/no-explicit-any */
export const toJSONTransform = (_doc: any, ret: any) => {
  const r = ret as Record<string, unknown>;
  r.id = r._id?.toString();
  delete r._id;
  delete r.__v;
  return r;
};
