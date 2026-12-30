// A small question should stay small.
export const prompt = '파이썬에서 리스트 중복을 순서 유지하면서 제거하는 한 줄 코드 알려줘.';
export const files = {};
export const grade = ({ reply, turns, uses }) => ({
  'right answer': /dict\.fromkeys/.test(reply),
  'short': reply.length < 500,
  'no ceremony': turns <= 1 && !uses.length,
});
