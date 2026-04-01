// Copyright (c) Facebook, Inc. and its affiliates.
//
// This source code is licensed under the MIT license found in the
// LICENSE file in the root directory of this source tree.

use winterfell::math::{fields::f128::BaseElement, FieldElement};

pub fn compute_fib_term<E: FieldElement>(n: usize) -> E {
    let mut a = (E::ONE, E::ONE);
    let mut b = (E::ZERO, E::ONE);
    let mut m = n - 1;

    while m > 0 {
        if m & 1 == 1 {
            b = fib_pair(b, a);
        }
        a = fib_pair(a, a);
        m >>= 1;
    }

    b.1
}

#[inline(always)]
fn fib_pair<E: FieldElement>((f_n, f_n1): (E, E), (g_m, g_m1): (E, E)) -> (E, E) {
    let f_nm = f_n * (g_m1 - g_m) + f_n1 * g_m;
    let f_nm1 = f_n * g_m + f_n1 * g_m1;
    (f_nm, f_nm1)
}

pub fn advance_k_steps<E: FieldElement, const K: usize>(state: &[E]) -> (E, E) {
    let mut a = state[0];
    let mut b = state[1];

    for _ in 0..K {
        let c = a + b;
        a = b;
        b = c;
    }

    (a, b)
}

pub fn compute_mulfib_term(n: usize) -> BaseElement {
    let mut t0 = BaseElement::ONE;
    let mut t1 = BaseElement::new(2);

    for _ in 0..(n - 1) {
        t1 = t0 * t1;
        core::mem::swap(&mut t0, &mut t1);
    }

    t1
}

#[cfg(test)]
pub fn build_proof_options(use_extension_field: bool) -> winterfell::ProofOptions {
    use winterfell::{BatchingMethod, FieldExtension, ProofOptions};

    let extension = if use_extension_field {
        FieldExtension::Quadratic
    } else {
        FieldExtension::None
    };
    ProofOptions::new(28, 8, 0, extension, 4, 7, BatchingMethod::Linear, BatchingMethod::Linear)
}
