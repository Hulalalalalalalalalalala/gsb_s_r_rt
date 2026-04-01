// Copyright (c) Facebook, Inc. and its affiliates.
//
// This source code is licensed under the MIT license found in the
// LICENSE file in the root directory of this source tree.

use winterfell::math::{fields::f128::BaseElement, FieldElement};

pub fn advance_k_steps<E: FieldElement>(mut a: E, mut b: E, k: usize) -> (E, E) {
    for _ in 0..k {
        let next = a + b;
        a = b;
        b = next;
    }
    (a, b)
}

pub fn compute_fib_term<E: FieldElement>(n: usize) -> E {
    let mut a11 = E::ONE;
    let mut a12 = E::ZERO;
    let mut a21 = E::ZERO;
    let mut a22 = E::ONE;

    let mut b11 = E::ONE;
    let mut b12 = E::ONE;
    let mut b21 = E::ONE;
    let mut b22 = E::ZERO;
    let mut m = n - 1;

    while m > 0 {
        if m & 1 == 1 {
            let c11 = a11 * b11 + a12 * b21;
            let c12 = a11 * b12 + a12 * b22;
            let c21 = a21 * b11 + a22 * b21;
            let c22 = a21 * b12 + a22 * b22;
            a11 = c11;
            a12 = c12;
            a21 = c21;
            a22 = c22;
        }
        let c11 = b11 * b11 + b12 * b21;
        let c12 = b11 * b12 + b12 * b22;
        let c21 = b21 * b11 + b22 * b21;
        let c22 = b21 * b12 + b22 * b22;
        b11 = c11;
        b12 = c12;
        b21 = c21;
        b22 = c22;
        m >>= 1;
    }

    a11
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
