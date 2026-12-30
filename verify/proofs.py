"""
Machine-checked proofs of the arithmetic invariants in docs/INVARIANTS.md, over unbounded values.
Each function below is a transcription of the named source; a change there needs a change here.

    pip install z3-solver
    python verify/proofs.py
"""
from z3 import And, Bool, BoolVal, If, Implies, Int, Not, Or, Real, RealVal, Solver, unsat

failed = []


def prove(name, claim, *assume):
    solver = Solver()
    solver.set(timeout=60_000)
    solver.add(*assume)
    # Contradictory assumptions would prove anything.
    assert solver.check().r == 1, f'assumptions of "{name}" cannot all hold'
    solver.add(Not(claim))
    result = solver.check()
    print(f"{'proved ' if result == unsat else 'NOT PROVED'}  {name}" + ('' if result == unsat else f'  ({result})'))
    if result != unsat:
        failed.append(name)


def maximum(a, b):
    return If(a > b, a, b)


# src/domain/progress.ts blockTime, after Math.round: block and elapsed are integers.
block, elapsed = Int('block'), Int('elapsed')
remaining, excess = maximum(0, block - elapsed), maximum(0, elapsed - block)
prove('block time: neither side is negative', And(remaining >= 0, excess >= 0))
prove('block time: never both time left and excess', Or(remaining == 0, excess == 0))
prove('block time: remaining - excess = block - elapsed', remaining - excess == block - elapsed)

# src/domain/progress.ts progressRatio and extraLessons.
current, total = Int('current'), Int('total')
quotient = Real('quotient')  # current / total
ratio = If(quotient < 1, quotient, RealVal(1))
prove('progress ratio is within [0, 1]', And(ratio >= 0, ratio <= 1), current >= 0, total > 0, quotient * total == current)
prove('extra lessons appear exactly past the total', (maximum(0, current - total) > 0) == (current > total))

# src/domain/progress.ts isSegmentFilled, with floating point error.
# ratio * 100 takes two roundings, so it is (100c/t)(1 + d) with |d| <= 2^-52.
# Write 100c = k*t + q and x = 1/t: the exact value is k + q*x, with q an integer.
d, x, q = Real('d'), Real('x'), Int('q')
limit, ulp, slack = 500_000_000, RealVal(1) / 2**52, RealVal(1) / 10**9
for k in range(10, 101, 10):
    computed = (k + q * x) * (1 + d)
    rounding = [-ulp <= d, d <= ulp, x >= RealVal(1) / limit, x <= 1]
    prove(f'segment {k}: filled when the share is done (totals up to {limit:,})',
          computed >= k - slack, q >= 0, q * x <= 100 - k, *rounding)
    # Below the mark q <= -1, so the exact value is at most k - x.
    below = Real('below')
    prove(f'segment {k}: empty when it is not (totals up to {limit:,})',
          below * (1 + d) < k - slack, below <= k - x, below >= 0, *rounding)


# The CHECK constraints on question_rounds, in SQL's three-valued logic: a CHECK passes unless FALSE.
class Value:
    def __init__(self, name):
        self.null, self.value = Bool(f'{name}_null'), Int(name)


def passes(known_false):
    return Not(known_false)


done, right = Value('total'), Value('correct')
check_total = passes(And(Not(done.null), done.value < 0))
# correct IS NULL OR correct BETWEEN 0 AND total
below_zero = And(Not(right.null), right.value < 0)
above_total = And(Not(right.null), Not(done.null), right.value > done.value)
check_correct = passes(Or(below_zero, above_total))
check_pair = done.null == right.null
prove('a stored result is absent, or 0 <= correct <= total',
      Or(And(done.null, right.null), And(Not(done.null), Not(right.null), 0 <= right.value, right.value <= done.value)),
      check_total, check_correct, check_pair)

raise SystemExit(1 if failed else 0)
