import { describe, test, expect } from 'vitest';
import Sluz, { VERSION } from '../src/sluz.js';
import pkg from '../package.json';

// -------------------------------------------------------------------
// Setup
// -------------------------------------------------------------------
const sluz = new Sluz();
sluz.assign('x', 7);
sluz.assign('y', [2, 4, 6]);
sluz.assign('key', 'val');
sluz.assign('first', 'Scott');
sluz.assign('last', 'Baker');
sluz.assign('animal', 'Kitten');
sluz.assign('word', 'cRaZy');
sluz.assign('debug', 1);
sluz.assign('array', ['one', 'two', 'three']);
sluz.assign('cust', { first: 'Scott', last: 'Baker' });
sluz.assign('number', 15);
sluz.assign('zero', 0);
sluz.assign('members', [{ first: 'Scott', last: 'Baker' }, { first: 'Jason', last: 'Doolis' }]);
sluz.assign('subarr', { one: [2, 4, 6], two: [3, 6, 9] });
sluz.assign('arrayd', [[1, 2], [3, 4], [5, 6]]);
sluz.assign('empty', []);
sluz.assign('empty_string', '');
sluz.assign('null', null);
sluz.assign('true', 1);
sluz.assign('false', 0);
sluz.assign('conf', { main: 1, debug: 0 });
sluz.assign('single', ['only']);
sluz.assign({ color: 'yellow', age: 43, book: 'Dark Tower' });
sluz.assign('deep', { a: { b: { c: 'deepval' } } });

// Register test helper functions (matching Perl test's main:: injections)
sluz.registerModifier('truncate', (s, n) => String(s).slice(0, n));
sluz.registerModifier('join_comma', (arr, sep = ', ') => Array.prototype.join.call(arr, sep));
sluz.registerModifier('hello_world', () => 'Hello world');
sluz.registerModifier('return_false', () => 0);
sluz.registerModifier('return_null', () => undefined);
sluz.registerModifier('throws_exception', () => { throw new Error('boom'); });

// -------------------------------------------------------------------
// Test helpers
// -------------------------------------------------------------------
function sluzTest(input, expected, name) {
  test(name, () => {
    const got = sluz.parse(input);
    if (expected.startsWith('/') && expected.endsWith('/')) {
      const pat = expected.slice(1, -1);
      expect(got).toMatch(new RegExp(pat));
    } else {
      expect(String(got)).toBe(expected);
    }
  });
}

// -------------------------------------------------------------------
// Version drift-guard
// -------------------------------------------------------------------
test('exposes version matching package.json', () => {
  expect(VERSION).toBe(pkg.version);
  expect(Sluz.version).toBe(pkg.version);
  expect(new Sluz().version).toBe(pkg.version);
});

test('instance version is read-only', () => {
  expect(() => { new Sluz().version = 'nope'; }).toThrow(TypeError);
});

// -------------------------------------------------------------------
// Basic tests
// -------------------------------------------------------------------
sluzTest('Hello there'       , 'Hello there', 'Basic #1 - Static string');
sluzTest('{$first}'          , 'Scott'      , 'Basic #2 - Basic variable');
sluzTest('{$bogus_var}'      , ''           , 'Basic #3 - Missing variable');
sluzTest('{$cust.first}'     , 'Scott'      , 'Basic #5 - Hash Lookup');
sluzTest('{$array.1}'        , 'two'        , 'Basic #6 - Array Lookup');
sluzTest('{$array|count}'    , '3'          , 'Basic #7 - PHP Modifier array');
sluzTest('{$number + 3}'     , '18'         , 'Basic #8 - Addition');
sluzTest('{$number * $debug}', '15'         , 'Basic #9 - Multiplication of two vars');
sluzTest('{3}'               , '3'          , 'Basic #10 - Number literal');
sluzTest('{"Scott"}'         , 'Scott'      , 'Basic #11 - String literal');
sluzTest('{$x}'              , '7'          , 'Basic #12 - Single Character variable');

sluzTest('{$array[1]}', 'two', 'Basic #13 - Array Lookup - PHP Syntax');
sluzTest('{$cust["last"]}', 'Baker', 'Basic #14 - Hash Lookup - PHP Syntax');

// Default values
sluzTest('{$last|default:\'123\'}'        , 'Baker', 'Basic #15 - Default - Not Used');
sluzTest('{$zero|default:\'123\'}'        , '0'    , 'Basic #16 - Default - Zero Not Used');
sluzTest('{$empty_string|default:\'123\'}', '123'  , 'Basic #17 - Default - Empty String');
sluzTest('{$null|default:\'123\'}'        , '123'  , 'Basic #18 - Default - Null');
sluzTest('{$bogus_var|default:"?*%.|"}'   , '?*%.|', 'Basic #19 - Default - non word char');

// Default values must be quoted strings or numeric literals
test('Basic #19a - Unquoted default value throws 31558', () => {
  expect(() => sluz.parse('{$bogus_var|default:foo}')).toThrow(/31558/);
});
test('Basic #19b - Empty default value throws 31558', () => {
  expect(() => sluz.parse('{$bogus_var|default:}')).toThrow(/31558/);
});
test('Basic #19c - Variable default value throws 31558', () => {
  expect(() => sluz.parse('{$bogus_var|default:$first}')).toThrow(/31558/);
});
test('Basic #19d - Unquoted default with chained modifier throws 31558', () => {
  expect(() => sluz.parse('{$bogus_var|default:hi|upper}')).toThrow(/31558/);
});
sluzTest('{$bogus_var|default:0}', '0', 'Basic #19e - Numeric default is kept');
sluzTest('{$bogus_var|default:-1}', '-1', 'Basic #19f - Negative numeric default');
sluzTest('{$bogus_var|default:.5}', '0.5', 'Basic #19g - Leading-dot decimal default');
sluzTest('{$bogus_var|default:1e3}', '1000', 'Basic #19h - Exponent numeric default');
sluzTest('{$bogus_var|default:""}', '', 'Basic #19i - Empty quoted default is valid');
sluzTest('{$bogus_var|default:"$first"}', 'Scott', 'Default #16 - Interpolates in default (missing var)');
sluzTest('{$bogus_var|default:"<$first>"}', '<Scott>', 'Default #17 - Interpolation inside literal text');
sluzTest('{$bogus_var|default:"$bogus_var"}', '', 'Default #18 - Interpolated missing var yields empty');
sluzTest('{$zero|default:"$first"}', '0', 'Default #19 - Zero is not replaced by interpolated default');
sluzTest("{$bogus_var|default:''|upper}", '', 'Basic #19j - Empty quoted default with chained modifier');
sluzTest('{$bogus_var|default:1.}', '1', 'Basic #19k - Trailing-dot numeric default');

// Error tests
test('Basic #20 - Unclosed block', () => {
  expect(() => sluz.parse('{foo')).toThrow(/45821/);
});

test('Basic #21 - Unclosed block variable', () => {
  expect(() => sluz.parse('{$first')).toThrow(/45821/);
});

// Hash with default
sluzTest('{$cust.first|default:\'Jason\'}', 'Scott', 'Basic #22 - Hash with default value, not used');
sluzTest('{$cust.foo|default:\'Jason\'}', 'Jason', 'Basic #23 - Hash with default value, used');
sluzTest('{$array}', 'ARRAY', 'Basic #24 - Array used as a scalar');
sluzTest('{$first|substr:2}', 'ott', 'Basic #26 - PHP function with one param');
sluzTest('{$first|substr:2,2}', 'ot', 'Basic #27 - PHP function with two params');
sluzTest('{if !$cust.age}unknown{else}{$age}{/if}', 'unknown'    , 'Basic #28 - Negated hash lookup');

test('Basic #29 - Simple math that returns floating point', () => {
  const got = sluz.parse('{1.1234 + 2.3456}');
  expect(parseFloat(got)).toBeCloseTo(3.469, 3);
});

// Basic #30-#45 — default chaining, mixed types, math on vars, concatenation, ternary
sluzTest('{$bogus_var|default:\'hello\'|upper}', 'HELLO', 'Basic #30 - Default chained with modifier (empty var)');
sluzTest('{$last|default:\'nobody\'|upper}', 'BAKER', 'Basic #31 - Default chained with modifier (non-empty var)');
sluzTest('{$number + $null}', '15', 'Basic #32 - Mixed types: number + null');
sluzTest('{$number + $x}', '22', 'Basic #33 - Mixed types: number + numeric string');
sluzTest('{$empty_string|default:"N/A"}', 'N/A', 'Basic #34 - Default with forward slash (empty)');
sluzTest('{$first|default:"N/A"}', 'Scott', 'Basic #35 - Default with forward slash (non-empty)');
sluzTest('{$empty_string|default:"path/to/file"}', 'path/to/file', 'Basic #36 - Default with path containing slashes');
sluzTest('{$empty_string|default:"yes/no"}', 'yes/no', 'Basic #37 - Default with slash abbreviation');
sluzTest("{$empty_string|default:\"C:\\\"}", "C:\\", 'Basic #38 - Default with backslash');
sluzTest('{$x - 3}', '4', 'Basic #39 - Subtraction on a variable');
sluzTest('{3 - $x}', '-4', 'Basic #40 - Subtraction with leading constant');
sluzTest('{$x / 2}', '3.5', 'Basic #41 - Division on a variable');
sluzTest('{$x % 3}', '1', 'Basic #42 - Modulo on a variable');
sluzTest('{$x * 3}', '21', 'Basic #43 - Multiplication on a variable');
sluzTest('{$first . " " . $last}', 'Scott Baker', 'Basic #44 - String concatenation');
sluzTest('{$x > 3 ? "yes" : "no"}', 'yes', 'Basic #45 - Ternary expression');

// Direct output of falsy values
sluzTest('{$zero}', '0', 'Basic #49 - Direct output of zero (falsy)');
sluzTest('{$true}', '1', 'Basic #50 - Direct output of true (truthy)');
sluzTest('{$null}', '', 'Basic #52 - Direct output of null (falsy)');

// Multi-level dot paths
sluzTest('{$deep.a.b.c}', 'deepval', 'Basic #53 - Multi-level dot path (3 levels)');
sluzTest('{$deep.a.b.x|default:"dflt"}', 'dflt', 'Basic #54 - Multi-level dot path with default');
sluzTest('{$bogus_var|default:"a:b"}', 'a:b', 'Basic #55 - Default with colon inside quotes');

// Bare function/expression blocks
test('Error #5 - call to undefined function', () => {
  expect(() => sluz.parse('{undefined_func()}')).toThrow(/18933/);
});

// -------------------------------------------------------------------
// Custom/User functions
// -------------------------------------------------------------------
sluzTest('{$word|truncate:3}', 'cRa', 'Custom function #1 - Modifier with param');
sluzTest('{$last|truncate:4|truncate:2}', 'Ba', 'Custom function #2 - Two modifiers with params');
sluzTest('{$y|join_comma}', '2, 4, 6', 'Custom function #3 - Function with default param');
sluzTest('{$y|join_comma:9}' , '29496', 'Custom function #4 - Function with integer param');
sluzTest('{$y|join_comma:"*"}', '2*4*6', 'Custom function #5 - Function with string param');
sluzTest('{$y|join_comma:"|"}', '2|4|6', 'Custom function #6 - Function with string param pipe');
sluzTest('{$y|join_comma:","}', '2,4,6', 'Custom function #7 - Function with string param pipe comma');
sluzTest('{$y|join_comma:"\'"}', "2'4'6", 'Custom function #8 - Function with string param pipe single quote');
sluzTest('{$y|join_comma:"; "}', "2; 4; 6", 'Custom function #9 - Function with string param and space');
sluzTest("{\$y|join_comma:\"\t\"}", "2\t4\t6", 'Custom function #10 - Function with string param and tab');
test('Custom function #14 - Unquoted syntax-invalid param throws 31558', () => {
  expect(() => sluz.parse('{$y|join_comma:;}')).toThrow(/31558/);
});
test('Custom function #15 - Unquoted unknown identifier param throws 31558', () => {
  expect(() => sluz.parse('{$y|join_comma:abc}')).toThrow(/31558/);
});
sluzTest('{$y|join_comma:0}', '20406', 'Custom function #16 - Unquoted zero param is kept');
sluzTest('{$y|join_comma:-1}', '2-14-16', 'Custom function #17 - Unquoted negative number param');
sluzTest('{$y|join_comma:1.5}', '21.541.56', 'Custom function #18 - Unquoted decimal param');
test('Custom function #19 - Bare JS global undefined throws 31558', () => {
  expect(() => sluz.parse('{$y|join_comma:undefined}')).toThrow(/31558/);
});
test('Custom function #20 - Bare JS global Math throws 31558', () => {
  expect(() => sluz.parse('{$y|join_comma:Math}')).toThrow(/31558/);
});
test('Custom function #21 - Bare JS global NaN throws 31558', () => {
  expect(() => sluz.parse('{$y|join_comma:NaN}')).toThrow(/31558/);
});
test('Custom function #13 - Exception in modifier throws 79134', () => {
  expect(() => sluz.parse('{$word|throws_exception}')).toThrow(/79134/);
});

// -------------------------------------------------------------------
// Function blocks
// -------------------------------------------------------------------
sluzTest('{hello_world()}', 'Hello world', 'Function #1 - Hello world');

test('Function #2 - Return false', () => {
  expect(String(sluz.parse('{return_false()}'))).toBe('0');
});

test('Function #3 - Return null', () => {
  expect(() => sluz.parse('{return_null()}')).toThrow(/18933/);
});

// -------------------------------------------------------------------
// Error blocks
// -------------------------------------------------------------------
test('Error #1 - bare string', () => {
  expect(() => sluz.parse('{junk}')).toThrow(/73467/);
});

test('Error #2 - string with action char', () => {
  expect(() => sluz.parse('{junk(')).toThrow(/45821/);
});

test('Error #3 - syntax error', () => {
  expect(() => sluz.parse('{$number + array}')).toThrow(/18933/);
});

test('Error #4 - syntax error', () => {
  expect(() => sluz.parse('{if debug}')).toThrow(/73467/);
});

// Unclosed control blocks must yield 45821 (matching PHP)
test('Error #9 - unclosed if', () => {
  expect(() => sluz.parse('{if $x}foo')).toThrow(/45821/);
});

test('Error #10 - unclosed if with else', () => {
  expect(() => sluz.parse('{if $x}foo{else}bar')).toThrow(/45821/);
});

test('Error #11 - unclosed foreach', () => {
  expect(() => sluz.parse('{foreach $array as $item}foo')).toThrow(/45821/);
});

test('Error #12 - unclosed literal', () => {
  expect(() => sluz.parse('{literal}foo')).toThrow(/45821/);
});

// -------------------------------------------------------------------
// If tests
// -------------------------------------------------------------------
sluzTest('{if $debug}DEBUG{/if}'                                , 'DEBUG'   , 'If #1 - Simple');
sluzTest('{if $bogus_var}DEBUG{/if}'                            , ''        , 'If #2 - Missing var');
sluzTest('{if $debug}{$first}{/if}'                             , 'Scott'   , 'If #3 - Variable as payload');
sluzTest('{if $debug}{if $debug}FOO{/if}{/if}'                  , 'FOO'     , 'If #4 - Nested');
sluzTest('{if $x}{if $null}yes{else}no{/if}{/if}'               , 'no'      , 'If #5 - Nested with else');
sluzTest('{if $one}{if $name}Yes{else}No{/if}{else}Unknown{/if}', 'Unknown' , 'If #6 - Nested with two elses');
sluzTest('{if $bogus_var}YES{else}NO{/if}'                      , 'NO'      , 'If #7 - Else');
sluzTest('{if $cust.first}{$cust.first}{/if}'                   , 'Scott'   , 'If #8 - Hash lookup');
sluzTest('{if $number > 10}GREATER{/if}'                        , 'GREATER' , 'If #9 - Comparison');
sluzTest('{if $bogus_var || $key}KEY{/if}'                      , 'KEY'     , 'If #10 - ||');
sluzTest('{if $number == 15 && $debug}YES{/if}'                 , 'YES'     , 'If #11 - Two comparisons');
sluzTest('{if !$verbose}QUIET{/if}'                             , 'QUIET'   , 'If #12 - Negated comparison');
sluzTest('{if ($zero || $number > 10)}YES{/if}'                 , 'YES'     , 'If #13 - Parens');
sluzTest('{if count($array) > 2}YES{/if}'                       , 'YES'     , 'If #14 - PHP function conditional');
sluzTest('{if $debug}{$key}{$last}{/if}'                        , 'valBaker', 'If #15 - Two block payload');
sluzTest('{if $debug}ONE{else}TWO{/if}'                         , 'ONE'     , 'If #16 - Else not needed');
sluzTest('{if $zero}1{elseif $debug}2{else}3{/if}'              , '2'       , 'If #17 - Elseif');
sluzTest('{if $key}{if $one}one{elseif $x}X{else}ELSE{/if}{/if}', 'X'       , 'If #18 - Nested if with elseif');
sluzTest('{if $number}1{if $key}2{/if}3{/if}'                   , '123'     , 'If #19 - Nested if leading/trailing chars');
sluzTest('{if $true}123{else}456{/if}'                          , '123'     , 'If #20 - Boolean');
sluzTest('{if !$true}123{else}456{/if}'                         , '456'     , 'If #21 - Boolean inverted');
sluzTest('{if $conf.main}123{else}456{/if}'                     , '123'     , 'If #22 - Hash boolean');
sluzTest('{if !$conf.main}123{else}456{/if}'                    , '456'     , 'If #23 - Hash boolean inverted');
sluzTest('{if $x}{if $y}yes{/if}{else}no{/if}'                  , 'yes'     , 'If #24 - Nested if with an else');
sluzTest('{if true}a{else}b{if true}c{/if}{/if}'                , 'a'       , 'If #25 - Nested with true');
sluzTest('{if false}a{else}b{if true}c{/if}{/if}'               , 'bc'      , 'If #26 - Nested with false');
sluzTest('{if true}{/if}'                                       , ''        , 'If #27 - If with "" for payload');

// #28-29: Tags on their own lines must not emit extra \n before payload (bug regression)
const _ifOwnLineTrue = `A
{if \$debug}
YES
{else}
NO
{/if}`;
const _ifOwnLineFalse = `A
{if \$bogus_var}
YES
{else}
NO
{/if}`;

sluzTest(_ifOwnLineTrue, 'A\nYES\n', 'If #28 - Tag on own line, true branch, no extra blank line');
sluzTest(_ifOwnLineFalse, 'A\nNO\n', 'If #29 - Tag on own line, false/else branch, no extra blank line');

sluzTest('{if $zero}1{elseif $bogus_var}2{elseif $debug}3{else}4{/if}', '3', 'If #30 - Multiple elseif');
sluzTest('{if $first == "Scott"}YES{else}NO{/if}', 'YES', 'If #31 - Double-quoted string comparison');
sluzTest('{if $number + 2 > 10}YES{/if}', 'YES', 'If #32 - Arithmetic in condition (true)');
sluzTest('{if $number - 20 > 10}YES{/if}', '', 'If #33 - Arithmetic in condition (false)');
sluzTest("{if \$bogus_var}\nONE\n{elseif \$debug}\nTWO\n{else}\nTHREE\n{/if}", "TWO\n", 'If #34 - if/elseif/else tags on own lines');
sluzTest('{if $zero}1{elseif $debug}2{/if}', '2', 'If #35 - Elseif without else (true)');
sluzTest('{if $zero}1{elseif $bogus_var}2{/if}', '', 'If #36 - Elseif without else (false)');

// Fast-path condition evaluation (port from PHP If #40-#51)
sluzTest('{if $conf.main}YES{/if}', 'YES', 'If #40 - Dotted condition fast path');
sluzTest('{if $number != 10}YES{/if}', 'YES', 'If #41 - Fast path != (true)');
sluzTest('{if $number !== 15}YES{/if}', '', 'If #42 - Fast path !== (false, same value)');
sluzTest('{if $number >= 15}YES{/if}', 'YES', 'If #43 - Fast path >= (true)');
sluzTest('{if $number <= 14}YES{/if}', '', 'If #44 - Fast path <= (false)');
sluzTest('{if $number < 20}YES{/if}', 'YES', 'If #45 - Fast path < (true)');
sluzTest('{if $number > 20}YES{/if}', '', 'If #46 - Fast path > (false)');
sluzTest('{if $number > $x}YES{/if}', 'YES', 'If #47 - Fast path var-vs-var (15 > 7)');
sluzTest('{if $x == $x}YES{/if}', 'YES', 'If #48 - Fast path var-vs-var equality');
sluzTest("{if \$first == 'Scott'}YES{else}NO{/if}", 'YES', 'If #49 - Single-quoted string comparison');
sluzTest('{if $bogus_var}{elseif $cust.first}X{/if}', 'X', 'If #50 - Elseif with dotted variable');
sluzTest('{if $bogus}{elseif $subarr.one.0}Y{/if}', 'Y', 'If #51 - Elseif with multi-level dotted variable');

// Inline {if} blocks: the newline that ends their line is content and
// must survive. Block-style blocks swallow it (their content already
// ends with a newline of its own).
sluzTest("Two:{if $debug}YES - {$key}{/if}\nThree: end\n"  , "Two:YES - val\nThree: end\n", 'If #54 - Inline if keeps the trailing newline');
sluzTest("Two:{if $zero}YES{else}NO{/if}\nThree: end\n"    , "Two:NO\nThree: end\n"       , 'If #55 - Inline if/else keeps the trailing newline');
sluzTest("A{if $debug}B{if $debug}C{/if}D{/if}E\n"         , "ABCDE\n"                    , 'If #56 - Nested inline if keeps the trailing newline');
sluzTest("{if $debug}\nYES\n{/if}\nThree: end\n"           , "YES\nThree: end\n"          , 'If #57 - Block style if swallows the trailing newline');
sluzTest("{if $zero}\nYES\n{else}\nNO\n{/if}\nThree: end\n", "NO\nThree: end\n"           , 'If #58 - Block style if/else swallows the trailing newline');
sluzTest("{if $debug}{/if}\nThree: end\n"                  , "Three: end\n"               , 'If #59 - Empty if payload swallows the trailing newline');
sluzTest("Two:{if $debug}YES{/if}"                         , "Two:YES"                    , 'If #60 - Inline if at end of template');

// -------------------------------------------------------------------
// Foreach tests
// -------------------------------------------------------------------
sluzTest('{foreach $array as $num}{$num}{/foreach}'                         , 'onetwothree'      , 'Foreach #1 - Simple');
sluzTest("{foreach \$array as \$num}\n{\$num}\n{/foreach}"                  , "one\ntwo\nthree\n", 'Foreach #2 - Simple with whitespace');
sluzTest('{foreach $members as $x}{$x.first}{/foreach}'                     , 'ScottJason'       , 'Foreach #3 - Hash');
sluzTest('{foreach $arrayd as $x}{$x.1}{/foreach}'                          , '246'              , 'Foreach #4 - Array');
sluzTest('{foreach $arrayd as $key => $val}{$key}:{$val.0}{/foreach}'       , '0:11:32:5'        , 'Foreach #6 - Key/val array');
sluzTest('{foreach $members as $id => $x}{$id}{$x.first}{/foreach}'         , '0Scott1Jason'     , 'Foreach #7 - Key/val hash');
sluzTest('{foreach $subarr.one as $id}{$id}{/foreach}'                      , '246'              , 'Foreach #8 - Hash key');
sluzTest('{foreach $bogus_var as $x}one{/foreach}'                          , ''                 , 'Foreach #9 - Missing var');
sluzTest('{foreach $empty as $x}one{/foreach}'                              , ''                 , 'Foreach #10 - Empty array');
sluzTest('{foreach $array as $i => $x}{$i}{$x}{/foreach}'                   , '0one1two2three'   , 'Foreach #11 - One char variables');
sluzTest('{foreach $array as $i => $x}{if $x}{$x}{/if}{/foreach}'           , 'onetwothree'      , 'Foreach #12 - Foreach with nested if');
sluzTest('{foreach $arrayd as $i => $x}{if $x.1}{$x.1}{/if}{/foreach}'      , '246'              , 'Foreach #13 - Foreach with nested if (array)');
sluzTest('{foreach $null as $x}one{/foreach}'                               , ''                 , 'Foreach #14 - Null');
sluzTest('{foreach $first as $x}{$first}{/foreach}'                         , 'Scott'            , 'Foreach #15 - Scalar');
sluzTest('{foreach $array as $i}{foreach $array as $i}x{/foreach}{/foreach}', 'xxxxxxxxx'        , 'Foreach #16 - Nested');

// Foreach variable persistence tests
sluzTest('{$x}', '7', 'Foreach #17 - NOT overwrite variable - previously set');
sluzTest('{$i}', '' , 'Foreach #18 - NOT overwrite variable - no initial value');

sluzTest('{foreach $y as $z}{$z}{/foreach}'                                   , '246'             , 'Foreach #19 - Foreach one char key');
sluzTest('{foreach $array as $x}{if $__FOREACH_FIRST}FIRST{/if}{$x}{/foreach}', 'FIRSTonetwothree', 'Foreach #20 - Foreach FIRST item');
sluzTest('{foreach $array as $x}{$x}{if $__FOREACH_LAST}LAST{/if}{/foreach}'  , 'onetwothreeLAST' , 'Foreach #21 - Foreach LAST item');
sluzTest('{foreach $array as $x}{$x}{$__FOREACH_INDEX}{/foreach}'             , 'one0two1three2'  , 'Foreach #22 - Foreach index');
sluzTest('{foreach $single as $x}{$__FOREACH_FIRST}{$__FOREACH_LAST}{/foreach}', '11'              , 'Foreach #23 - Single element FIRST/LAST both true');
sluzTest('{foreach $cust as $k => $v}{$k}:{$v},{/foreach}'                     , 'first:Scott,last:Baker,', 'Foreach #24 - String keys');
sluzTest('{foreach $cust as $k=>$v}{$k}:{$v},{/foreach}'                       , 'first:Scott,last:Baker,', 'Foreach #26 - No spaces around =>');
sluzTest('{foreach  $array  as  $num}{$num}{/foreach}'                         , 'onetwothree'            , 'Foreach #27 - Multiple spaces');
sluzTest('{foreach $cust  as  $k  =>  $v}{$k}:{$v},{/foreach}'                 , 'first:Scott,last:Baker,', 'Foreach #28 - Multiple spaces around =>');
sluzTest("{foreach\n\$array\nas\n\$num}{\$num}{/foreach}"                      , 'onetwothree'            , 'Foreach #29 - Newlines between parts');
sluzTest("{foreach\t\$array\tas\t\$num}{\$num}{/foreach}"                      , 'onetwothree'            , 'Foreach #30 - Tabs between parts');
sluzTest('{foreach $array as $num }{$num}{/foreach}'                           , 'onetwothree'            , 'Foreach #31 - Trailing space before close');

// -------------------------------------------------------------------
// Plain text tests
// -------------------------------------------------------------------
sluzTest('Scott'                      , 'Scott'                      , 'Plain text #1 - Static text');
sluzTest('<div>Scott</div>'           , '<div>Scott</div>'           , 'Plain text #2 - HTML');
sluzTest('function foo() { return 3 }', 'function foo() { return 3 }', 'Plain text #3 - Function definition');

// -------------------------------------------------------------------
// Bad block tests
// -------------------------------------------------------------------
sluzTest(' {$first} ', ' Scott ', 'Bad block #1 - Padding with whitespace');

test('Bad block #2 - {word}', () => {
  expect(() => sluz.parse('{first}')).toThrow(/73467/);
});

// -------------------------------------------------------------------
// Literal tests
// -------------------------------------------------------------------
sluzTest('{literal}{{/literal}'                  , '{'                  , 'Literal #1 - {');
sluzTest('{literal}}{/literal}'                  , '}'                  , 'Literal #2 - }');
sluzTest('{literal}{}{/literal}'                 , '{}'                 , 'Literal #3 - Literal + {}');
sluzTest('{literal}{foreach}{/literal}'          , '{foreach}'          , 'Literal #4 - {literal}');
sluzTest('{literal}{literal}{/literal}{/literal}', '{literal}{/literal}', 'Literal #5 - Meta literal');
sluzTest(' { '                                   , ' { '                , 'Literal #6 - { with whitespace');
sluzTest('{}'                                    , '{}'                 , 'Literal #7 - Raw {}');
sluzTest('{literal}\nfoo\n{/literal}', 'foo', 'Literal #8 - Standalone literal block strips line \\n');
sluzTest('x{literal}\nfoo\n{/literal}', 'x\nfoo', 'Literal #9 - Inline literal (open) keeps \\n');
sluzTest('{literal}\nfoo\n{/literal}y', 'foo\ny', 'Literal #10 - Inline literal (close) keeps \\n');
sluzTest('{literal}{literal}{/literal}', '{literal}', 'Literal #11 - Raw {literal}');
sluzTest('{literal}{literal}{/literal}x', '{literal}x', 'Literal #12 - Raw {literal}x');
sluzTest('x{literal}{literal}{/literal}', 'x{literal}', 'Literal #13 - Raw x{literal}');
sluzTest('x{literal}{literal}{/literal}x', 'x{literal}x', 'Literal #14 - Raw x{literal}x');

// -------------------------------------------------------------------
// Whitespace-padded brackets tests
// -------------------------------------------------------------------
// literal text containing { } ; outside any tag is passed through
// verbatim. These two are kept as plain text by the tokenizer's outside-
// whitespace guard (the { is surrounded by spaces), so they render unchanged.
sluzTest('function(foo) { $i = 10; }' , 'function(foo) { $i = 10; }', 'Whitespace-padded #1 - Braces/semicolon literal');
sluzTest('foo() { bar }'              , 'foo() { bar }'             , 'Whitespace-padded #2 - Braces literal');

// §4: whitespace adjacent to a delimiter (lead, tail, or both) is error #50981
test('Whitespace-adjacent #1 - Leading whitespace throws 50981', () => {
  const s = new Sluz(); s.assign('x', 7);
  expect(() => s.parse('{ $foo}')).toThrowError(/error #50981/);
});
test('Whitespace-adjacent #2 - Trailing whitespace throws 50981', () => {
  const s = new Sluz(); s.assign('x', 7);
  expect(() => s.parse('{$foo }')).toThrowError(/error #50981/);
});
test('Whitespace-adjacent #3 - Both sides whitespace throws 50981', () => {
  const s = new Sluz(); s.assign('x', 7);
  expect(() => s.parse('{ $foo }')).toThrowError(/error #50981/);
});
test('Whitespace-adjacent #4 - Leading whitespace with modifier throws 50981', () => {
  const s = new Sluz(); s.assign('foo', 'x');
  expect(() => s.parse('{ $foo|upper}')).toThrowError(/error #50981/);
});
test('Whitespace-adjacent #5 - Trailing whitespace with modifier throws 50981', () => {
  const s = new Sluz(); s.assign('foo', 'x');
  expect(() => s.parse('{$foo|upper }')).toThrowError(/error #50981/);
});
test('Whitespace-adjacent #6 - Both sides expression throws 50981', () => {
  const s = new Sluz();
  expect(() => s.parse('{ 3 + 4 }')).toThrowError(/error #50981/);
});
test('Whitespace-adjacent #7 - Trailing whitespace expression throws 50981', () => {
  const s = new Sluz(); s.assign('x', 7);
  expect(() => s.parse('{$x + 1 }')).toThrowError(/error #50981/);
});

// -------------------------------------------------------------------
// Whitespace input/output
// -------------------------------------------------------------------
sluzTest("{$x}{$x}"                                     , '77'                 , 'Whitespace input/output #1');
sluzTest("{$x} {$x}"                                    , '7 7'                , 'Whitespace input/output #2');
sluzTest("{$x}\n{$x}"                                   , "7\n7"               , 'Whitespace input/output #3');
sluzTest("{foreach \$y as \$x}{\$x}{/foreach}"          , '246'                , 'Whitespace input/output #4');
sluzTest("{foreach \$y as \$x}\n{\$x}\n{/foreach}"      , "2\n4\n6\n"          , 'Whitespace input/output #5');
sluzTest("{if \$x}{\$x}{/if}"                           , '7'                  , 'Whitespace input/output #6');
sluzTest("{if \$x}\n{\$x}\n{/if}"                       , "7\n"                , 'Whitespace input/output #7');
sluzTest("{foreach \$y as \$x}\n{\$x}\n{/foreach}\nlast", "2\n4\n6\nlast"      , 'Whitespace input/output #8');
sluzTest("{foreach \$array as \$x}{\$x} {/foreach}\nEND", "one two three \nEND", 'Whitespace input/output #9');
sluzTest("{foreach \$y as \$x}{\$x}{/foreach}\nEND"     , "246\nEND"          , 'Whitespace input/output #10');

// -------------------------------------------------------------------
// Comment tests
// -------------------------------------------------------------------
sluzTest('{* Comment *}'           , '', 'Comment #1 - With text');
sluzTest('{* ********* *}'         , '', 'Comment #2 - ******');
sluzTest('{**}'                    , '', 'Comment #3 - No whitespace');
sluzTest('{*{$array|count}*}'      , '', 'Comment #4 - Variable inside');
sluzTest('{* {* nested *} *}'      , '', 'Comment #5 - Nested');
sluzTest('{* {* {* nested *} *} *}', '', 'Comment #6 - Triple Nested');

// -------------------------------------------------------------------
// Adjacent comments (bugfix — was throwing 73467)
// -------------------------------------------------------------------
sluzTest('{* a *}{* b *}', '', 'Comment #7 - Adjacent comments');
sluzTest('{* one *}{* two *}{* three *}', '', 'Comment #8 - Three adjacent comments');
sluzTest('before{* comment *}after', 'beforeafter', 'Comment #9 - Comment between text');
sluzTest('{$x}{* comment *}{$x}', '77', 'Comment #10 - Comments around variable');

// Bugfix — comment-only lines leak newline
sluzTest("{* line1 *}\n{* line2 *}", '', 'Comment #11 - Adjacent comment lines');
sluzTest("{* a *}\n{\$x}", '7', 'Comment #12 - Comment then variable on next line');
sluzTest("start\n{* mid *}\nend", "start\nend", 'Comment #13 - Comment on own line');
sluzTest("{* a *}\n{* b *}\n{* c *}", '', 'Comment #14 - Three adjacent comment lines');
sluzTest("{* line1\nline2 *}", '', 'Comment #15 - Multi-line comment');
sluzTest("{* line1\n{$first}\nline2 *}", '', 'Comment #16 - Multi-line comment with variable');
sluzTest('{* a *} {* b *}', ' ', 'Comment #17 - Comments separated by a space');

// -------------------------------------------------------------------
// Built-in modifier tests
// -------------------------------------------------------------------
sluzTest('{$word|upper}'                   , 'CRAZY', 'Built-in modifier #1 - upper');
sluzTest('{$word|lower}'                   , 'crazy', 'Built-in modifier #2 - lower');
sluzTest('{$word|ucfirst}'                 , 'CRaZy', 'Built-in modifier #3 - ucfirst');
sluzTest('{$first|trim}'                   , 'Scott', 'Built-in modifier #4 - trim');
sluzTest('{$first|replace:"Scott","Jason"}', 'Jason', 'Built-in modifier #5 - replace');
sluzTest('{$first|length}'                 , '5'    , 'Built-in modifier #6 - length');
sluzTest('{$y|join:"-"}'                   , '2-4-6', 'Built-in modifier #7 - join');
sluzTest('{$array|first}'                  , 'one'  , 'Built-in modifier #8 - first (array)');
sluzTest('{$array|last}'                   , 'three', 'Built-in modifier #9 - last (array)');
sluzTest('{$first|first}'                  , 'S'    , 'Built-in modifier #10 - first (string)');
sluzTest('{$first|last}'                   , 't'    , 'Built-in modifier #11 - last (string)');

// -------------------------------------------------------------------
// Error code tests
// -------------------------------------------------------------------
test('Error code #1 - 48724 unclosed comment', () => {
  expect(() => sluz.parse('{* unclosed')).toThrow(/48724/);
});

test('Error code #2 - 47204 unknown modifier', () => {
  expect(() => sluz.parse('{$word|uppr}')).toThrow(/47204/);
});

// -------------------------------------------------------------------
// Foreach over plain objects
// -------------------------------------------------------------------
sluz.assign('obj', { a: 1, b: 2, c: 3 });

sluzTest('{foreach $obj as $k => $v}{$k}:{$v} {/foreach}'                                                       , 'a:1 b:2 c:3 ' , 'Foreach object #1 - Key/value iteration');
sluzTest('{foreach $obj as $v}{$v} {/foreach}'                                                                  , '1 2 3 '       , 'Foreach object #2 - Value only');
sluzTest('{foreach $obj as $k => $v}{if $__FOREACH_FIRST}first{/if}{$k}{if $__FOREACH_LAST} last{/if}{/foreach}', 'firstabc last', 'Foreach object #3 - Magic variables');

// Iterables (generators, Map, Set) are iterated, not rendered as empty
function* sluzTestGen() { yield 'a'; yield 'b'; }
sluz.assign('gen', sluzTestGen());
sluz.assign('map', new Map([['k1', 'x'], ['k2', 'y']]));
sluz.assign('set', new Set(['u', 'w']));
sluzTest('{foreach $gen as $v}<{$v}>{/foreach}'                                , '<a><b>', 'Foreach iterable #1 - Generator values');
sluzTest('{foreach $map as $k => $v}{$k}={$v};{/foreach}'                      , 'k1=x;k2=y;', 'Foreach iterable #2 - Map keys preserved');
sluzTest('{foreach $set as $v}{$v}{/foreach}'                                  , 'uw', 'Foreach iterable #3 - Set values');

// -------------------------------------------------------------------
// Deep variable access
// -------------------------------------------------------------------
sluzTest('{$members.0.first}'      , 'Scott' , 'Deep access #1 - Array index then hash key');
sluzTest('{$members.1.last}'       , 'Doolis', 'Deep access #2 - Array index then hash key (second element)');
sluzTest('{$cust.nonexistent.deep}', ''      , 'Deep access #3 - Missing intermediate key');
sluzTest('{$array.99}'             , ''      , 'Deep access #4 - Array index out of bounds');
sluzTest('{$first.nonexistent}'    , ''      , 'Deep access #5 - Property on scalar');

// -------------------------------------------------------------------
// Modifier edge cases
// -------------------------------------------------------------------
sluz.assign('offset', 2);

sluzTest('{$first|substr:$offset}' , 'ott', 'Modifier edge #1 - Variable as argument');
sluzTest('{$word|upper|truncate:3}', 'CRA', 'Modifier edge #2 - Chained built-in + custom');
sluzTest('{$null|default:"hi"}'    , 'hi' , 'Modifier edge #3 - Default with null');
sluzTest('{$cust|count}'           , '2'  , 'Modifier edge #4 - Count on object');
sluzTest('{$first|count}'          , '1'  , 'Modifier edge #5 - Count on scalar');
sluzTest('{$null|count}'           , '1'  , 'Modifier edge #6 - Count on null (converted to empty string)');
sluzTest('{$empty|count}'          , '0'  , 'Modifier edge #7 - Count on empty array');

// -------------------------------------------------------------------
// Comparison operators
// -------------------------------------------------------------------
sluzTest('{$x < 10}', 'true' , 'Comparison #1 - Less than');
sluzTest('{$x <= 7}', 'true' , 'Comparison #2 - Less than or equal');
sluzTest('{$x >= 7}', 'true' , 'Comparison #3 - Greater than or equal');
sluzTest('{$x != 5}', 'true' , 'Comparison #4 - Not equal');
sluzTest('{$x > 10}', 'false', 'Comparison #5 - Greater than (false)');

// -------------------------------------------------------------------
// 3-level mixed block nesting
// -------------------------------------------------------------------
sluzTest('{if $debug}{foreach $array as $x}{if $x}{$x}{/if}{/foreach}{/if}', 'onetwothree', 'Mixed nesting #1 - if > foreach > if');
sluzTest('{foreach $array as $x}{if $x}{if $__FOREACH_FIRST}[{$x}]{else}{$x}{/if}{/if}{/foreach}', '[one]twothree', 'Mixed nesting #2 - foreach > if > if');

// -------------------------------------------------------------------
// === softened to ==
// -------------------------------------------------------------------
sluzTest('{1 === 1}', 'true', 'Strict equality #1 - === softened to ==');
sluzTest('{1 == 1}', 'true', 'Strict equality #2 - == works normally');

// -------------------------------------------------------------------
// _isNothing edge cases
// -------------------------------------------------------------------
sluzTest('{if $empty}yes{else}no{/if}', 'yes', 'isNothing #1 - Empty array is truthy in if');
sluzTest('{if $false}yes{else}no{/if}', 'no' , 'isNothing #2 - Zero is not nothing');
sluzTest('{$empty|count}'             , '0'  , 'isNothing #3 - Empty array count');

// -------------------------------------------------------------------
// registerModifier overriding built-ins
// -------------------------------------------------------------------
test('Override built-in #1 - Custom upper replaces built-in', () => {
  sluz.registerModifier('upper', s => `CUSTOM:${s}`);
  expect(sluz.parse('{$first|upper}')).toBe('CUSTOM:Scott');
  sluz.registerModifier('upper', s => String(s).toUpperCase());
});

// -------------------------------------------------------------------
// assign() edge cases
// -------------------------------------------------------------------
describe('assign key validation', () => {
  test('Assign #1 - Integer key is kept', () => {
    const s = new Sluz();
    s.assign({ 5: 'five', k: 'v' });
    expect(s.parse('{$5}{$k}')).toBe('fivev');
  });

  test('Assign #2 - Later batch assign overwrites on collision', () => {
    const s = new Sluz();
    s.assign({ k: 'old' });
    s.assign({ k: 'new' });
    expect(s.parse('{$k}')).toBe('new');
  });

  test('Assign #3 - Integer key/value pair', () => {
    const s = new Sluz();
    s.assign(5, 'five');
    expect(s.parse('{$5}')).toBe('five');
  });

  test.each([
    ['array', ['x']],
    ['object', {}],
    ['null', null],
    ['boolean', true],
  ])('Assign #4 - Non-string/int key (%s) is error 88201', (_, key) => {
    const s = new Sluz();
    expect(() => s.assign(key, 'v')).toThrow(/#88201/);
  });

  test('Assign #5 - Odd argument count is error 88201', () => {
    const s = new Sluz();
    expect(() => s.assign('x')).toThrow(/#88201/);
  });
});

sluz.assign('overwrite_test', 'original');
sluz.assign('overwrite_test', 'replaced');
sluzTest('{$overwrite_test}', 'replaced', 'Assign overwrite #1 - Reassign same key');

sluz.assign({ batch_a: 'A', batch_b: 'B' });
sluzTest('{$batch_a}-{$batch_b}', 'A-B', 'Assign batch #1 - Batch assign multiple keys');

// -------------------------------------------------------------------
// Expression edge cases
// -------------------------------------------------------------------
sluzTest('{-5 + 10}', '5'       , 'Expression #1 - Negative number');
sluzTest('{10 / 3}' , '/3\\.33/', 'Expression #2 - Division');
sluzTest('{10 % 3}' , '1'       , 'Expression #3 - Modulo');

// -------------------------------------------------------------------
// Escape / noescape modifier tests
// -------------------------------------------------------------------
sluz.assign('xss', '<script>alert(1)</script>');
sluz.assign('safe_html', '<b>bold</b>');
sluz.assign('items', ['<a>', '<b>', '<c>']);

sluzTest('{$xss|escape}'      , '&lt;script&gt;alert(1)&lt;/script&gt;', 'Escape #1 - XSS');
sluzTest('{$first|escape}'    , 'Scott'                                , 'Escape #2 - Plain text');
sluzTest('{$null|escape}'     , ''                                     , 'Escape #3 - Null');
sluzTest('{$zero|escape}'     , '0'                                    , 'Escape #4 - Zero');
sluzTest('{$empty_string|escape}', ''                                  , 'Escape #5 - Empty string');
sluzTest('{$array|escape}'    , 'ARRAY'                                , 'Escape #6 - Array ref');
sluzTest('{$cust|escape}'     , 'HASH'                                 , 'Escape #7 - Hash ref');
sluzTest('{$xss|upper|escape}'   , '&lt;SCRIPT&gt;ALERT(1)&lt;/SCRIPT&gt;', 'Escape #8 - Chained upper then escape');
sluzTest('{$xss|escape|upper}'   , '&LT;SCRIPT&GT;ALERT(1)&LT;/SCRIPT&GT;', 'Escape #9 - Chained escape then upper');
sluzTest('{foreach $items as $x}{$x|escape}{/foreach}', '&lt;a&gt;&lt;b&gt;&lt;c&gt;', 'Escape #10 - Foreach with escape');

// -------------------------------------------------------------------
// Auto-escape mode tests
// -------------------------------------------------------------------
describe('auto_escape', () => {
  const ae = new Sluz();
  ae.assign('xss', '<script>alert(1)</script>');
  ae.assign('safe_html', '<b>bold</b>');
  ae.assign('plain', 'Scott');
  ae.assign('x', 7);
  ae.assign('flag', 1);
  ae.assign('payload', '<img src=x>');
  ae.assign('items', ['<a>', '<b>', '<c>']);
  ae.setAutoEscape(true);

  ae.assign('zero', 0);
  ae.assign('null', null);
  ae.assign('array', ['one', 'two', 'three']);
  ae.assign('cust', { first: 'Scott', last: 'Baker' });
  ae.assign('empty_string', '');

  test('Auto-escape #1 - Plain var is escaped', () => {
    expect(ae.parse('{$xss}')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  test('Auto-escape #2 - Var with |escape, no double-escape', () => {
    expect(ae.parse('{$xss|escape}')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  test('Auto-escape #3 - Var with |noescape bypasses', () => {
    expect(ae.parse('{$xss|noescape}')).toBe('<script>alert(1)</script>');
  });

  test('Auto-escape #4 - Safe HTML auto-escaped', () => {
    expect(ae.parse('{$safe_html}')).toBe('&lt;b&gt;bold&lt;/b&gt;');
  });

  test('Auto-escape #5 - Safe HTML with |noescape', () => {
    expect(ae.parse('{$safe_html|noescape}')).toBe('<b>bold</b>');
  });

  test('Auto-escape #6 - Chained |upper|noescape', () => {
    expect(ae.parse('{$safe_html|upper|noescape}')).toBe('<B>BOLD</B>');
  });

  test('Auto-escape #7 - Chained |upper (auto-escaped)', () => {
    expect(ae.parse('{$safe_html|upper}')).toBe('&lt;B&gt;BOLD&lt;/B&gt;');
  });

  test('Auto-escape #8 - Foreach with auto-escape', () => {
    expect(ae.parse('{foreach $items as $x}{$x}{/foreach}')).toBe('&lt;a&gt;&lt;b&gt;&lt;c&gt;');
  });

  test('Auto-escape #9 - Foreach with |noescape', () => {
    expect(ae.parse('{foreach $items as $x}{$x|noescape}{/foreach}')).toBe('<a><b><c>');
  });

  test('Auto-escape #10 - If block auto-escaped', () => {
    expect(ae.parse('{if $flag}{$payload}{/if}')).toBe('&lt;img src=x&gt;');
  });

  test('Auto-escape #11 - If block with |noescape', () => {
    expect(ae.parse('{if $flag}{$payload|noescape}{/if}')).toBe('<img src=x>');
  });

  // Port from PHP Auto Escape #8/#10/#11 (PHP's ae instance never sets $x,
  // so {$x + 3} there is 3; here x=7 gives 10 — the point is it's NOT escaped)
  test('Auto-escape #12 - Expression block not escaped', () => {
    expect(ae.parse('{$x + 3}')).toBe('10');
  });

  test('Auto-escape #13 - Default value is escaped', () => {
    expect(ae.parse('{$empty_string|default:"<b>x</b>"}')).toBe('&lt;b&gt;x&lt;/b&gt;');
  });

  test('Auto-escape #14 - Default escapes even when var empty', () => {
    expect(ae.parse('{$bogus_var|default:"<b>...</b>"}')).toBe('&lt;b&gt;...&lt;/b&gt;');
  });

  test('Auto-escape #15 - Null var empty', () => {
    expect(ae.parse('{$null}')).toBe('');
  });

  test('Auto-escape #16 - Zero preserved', () => {
    expect(ae.parse('{$zero}')).toBe('0');
  });

  test('Auto-escape #17 - Array ref', () => {
    expect(ae.parse('{$array}')).toBe('ARRAY');
  });

  test('Auto-escape #18 - Hash ref', () => {
    expect(ae.parse('{$cust}')).toBe('HASH');
  });

  test('Auto-escape #19 - Empty string', () => {
    expect(ae.parse('{$empty_string}')).toBe('');
  });

  test('Auto-escape #20 - Plain text unchanged', () => {
    expect(ae.parse('{$plain}')).toBe('Scott');
  });
});

// -------------------------------------------------------------------
// Alternate delimiter tests
// -------------------------------------------------------------------
describe('alternate delimiters', () => {
  test('Alt #1 - Simple variable with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('first', 'Scott');
    expect(s.parse('[$first]')).toBe('Scott');
  });

  test('Alt #2 - Modifier with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('animal', 'kitten');
    expect(s.parse('[$animal|upper]')).toBe('KITTEN');
  });

  test('Alt #3 - Chained modifiers with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('word', 'hello');
    expect(s.parse('[$word|lower|ucfirst]')).toBe('Hello');
  });

  test('Alt #4 - If block with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('debug', 1);
    expect(s.parse('[if $debug]DEBUG[/if]')).toBe('DEBUG');
  });

  test('Alt #5 - If/else with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('debug', 0);
    expect(s.parse('[if $debug]YES[else]NO[/if]')).toBe('NO');
  });

  test('Alt #6 - Foreach with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('array', ['one', 'two', 'three']);
    expect(s.parse('[foreach $array as $i][$i][/foreach]')).toBe('onetwothree');
  });

  test('Alt #7 - Comment with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    expect(s.parse('[* comment *]')).toBe('');
  });

  test('Alt #8 - Literal with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('first', 'Scott');
    expect(s.parse('[literal][$first][/literal]')).toBe('[$first]');
  });

  test('Alt #9 - Multiple adjacent tags with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('a', 'X');
    s.assign('b', 'Y');
    s.assign('c', 'Z');
    expect(s.parse('[$a][$b][$c]')).toBe('XYZ');
  });

  test('Alt #10 - Unclosed tag error with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('first', 'Scott');
    expect(() => s.parse('[$first')).toThrow(/45821/);
  });

  test('Alt #11 - Restore default { } delimiters', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.set_delimiters('{', '}');
    s.assign('first', 'Scott');
    expect(s.parse('{$first}')).toBe('Scott');
  });

  test('Alt #12 - Angle bracket delimiters < >', () => {
    const s = new Sluz();
    s.set_delimiters('<', '>');
    s.assign('first', 'Scott');
    expect(s.parse('<$first>')).toBe('Scott');
  });

  test('Alt #13 - Expression block with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('x', 5);
    expect(s.parse('[$x + 3]')).toBe('8');
  });

  test('Alt #14 - Multiple instances with different delimiters', () => {
    const s1 = new Sluz();
    s1.set_delimiters('[', ']');
    s1.assign('first', 'Scott');
    const s2 = new Sluz();
    s2.assign('first', 'Jason');
    expect(s1.parse('[$first]')).toBe('Scott');
    expect(s2.parse('{$first}')).toBe('Jason');
  });

  test('Alt #15 - Regex-special delimiters [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('x', 42);
    expect(s.parse('[$x]')).toBe('42');
  });

  test('Alt #16 - Parentheses delimiters are rejected', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('(', ')')).toThrow(/#51235/);
  });

  test('Alt #17 - If/elseif/else with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('x', 5);
    expect(s.parse('[if $x > 10]BIG[elseif $x > 3]MED[else]SMALL[/if]')).toBe('MED');
  });

  test('Alt #18 - Nested foreach with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('array', ['a', 'b']);
    expect(s.parse('[foreach $array as $i][foreach $array as $j]x[/foreach][/foreach]')).toBe('xxxx');
  });

  test('Alt #19 - Nested if with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    s.assign('debug', 1);
    expect(s.parse('[if $debug][if $debug]INNER[/if][/if]')).toBe('INNER');
  });

  test('Alt #20 - Default modifier with [ ]', () => {
    const s = new Sluz();
    s.set_delimiters('[', ']');
    expect(s.parse('[$bogus|default:"fallback"]')).toBe('fallback');
  });
});

// -------------------------------------------------------------------
// Multi-character delimiter tests
// -------------------------------------------------------------------
describe('multi-character delimiters', () => {
  test('Multi #1 - Simple variable with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('first', 'Scott');
    expect(s.parse('{{$first}}')).toBe('Scott');
  });

  test('Multi #2 - Modifier with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('animal', 'kitten');
    expect(s.parse('{{$animal|upper}}')).toBe('KITTEN');
  });

  test('Multi #3 - Chained modifiers with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('word', 'hello');
    expect(s.parse('{{$word|lower|ucfirst}}')).toBe('Hello');
  });

  test('Multi #4 - If block with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('debug', 1);
    expect(s.parse('{{if $debug}}DEBUG{{/if}}')).toBe('DEBUG');
  });

  test('Multi #5 - If/else with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('debug', 0);
    expect(s.parse('{{if $debug}}ON{{else}}OFF{{/if}}')).toBe('OFF');
  });

  test('Multi #6 - If/elseif/else with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('n', 2);
    expect(s.parse('{{if $n == 1}}one{{elseif $n == 2}}two{{else}}many{{/if}}')).toBe('two');
  });

  test('Multi #7 - Foreach with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('items', ['a', 'b']);
    expect(s.parse('{{foreach $items as $i}}[{{$i}}]{{/foreach}}')).toBe('[a][b]');
  });

  test('Multi #8 - Comment with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    expect(s.parse('a{{* hidden *}}b')).toBe('ab');
  });

  test('Multi #9 - Literal with {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    expect(s.parse('{{literal}}{{$x}}{{/literal}}')).toBe('{{$x}}');
  });

  test('Multi #10 - Default braces are literal text under {{ }}', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.assign('x', 'v');
    expect(s.parse('function() { return {{$x}}; }')).toBe('function() { return v; }');
  });

  test('Multi #11 - Single-char delimiter next to multi-char tag', () => {
    const s = new Sluz();
    s.set_delimiters('<%', '%>');
    s.assign('name', 'Ann');
    expect(s.parse('Hi <%$name%>!')).toBe('Hi Ann!');
  });

  test('Multi #12 - Restore default braces after multi-char', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    s.set_delimiters('{', '}');
    s.assign('x', 'ok');
    expect(s.parse('{$x}')).toBe('ok');
  });

  test('Multi #14 - Variable with {% %}', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    s.assign('first', 'Scott');
    expect(s.parse('{%$first%}')).toBe('Scott');
  });

  test('Multi #15 - Modifier with {% %}', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    s.assign('animal', 'kitten');
    expect(s.parse('{%$animal|upper%}')).toBe('KITTEN');
  });

  test('Multi #16 - If/else with {% %}', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    s.assign('debug', 0);
    expect(s.parse('{%if $debug%}ON{%else%}OFF{%/if%}')).toBe('OFF');
  });

  test('Multi #17 - Foreach with {% %}', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    s.assign('items', ['a', 'b']);
    expect(s.parse('{%foreach $items as $i%}[{%$i%}]{%/foreach%}')).toBe('[a][b]');
  });

  test('Multi #18 - Comment with {% %}', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    expect(s.parse('a{%* hidden *%}b')).toBe('ab');
  });

  test('Multi #19 - Literal with {% %}', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    expect(s.parse('{%literal%}{%$x%}{%/literal%}')).toBe('{%$x%}');
  });

  test('Multi #20 - Default braces are literal text under {% %}', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    s.assign('x', 'v');
    expect(s.parse('function() { return {%$x%}; }')).toBe('function() { return v; }');
  });

  test('Multi #21 - Whitespace next to {% %} is error 50981', () => {
    const s = new Sluz();
    s.set_delimiters('{%', '%}');
    expect(() => s.parse('{% $x %}')).toThrow(/#50981/);
  });

  test('Multi #22 - Delimiter containing $ is rejected', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('<$', '$>')).toThrow(/#51235/);
  });

  test('Multi #23 - Bare name inside <% %> is error 73467', () => {
    const s = new Sluz();
    s.set_delimiters('<%', '%>');
    expect(() => s.parse('<%first%>')).toThrow(/#73467/);
  });

  test('Multi #13 - Whitespace next to multi-char delimiter is error 50981', () => {
    const s = new Sluz();
    s.set_delimiters('{{', '}}');
    expect(() => s.parse('{{ $x }}')).toThrow(/#50981/);
  });
});

// -------------------------------------------------------------------
// set_delimiters error tests
// -------------------------------------------------------------------
describe('set_delimiters errors', () => {
  test('Error - identical delimiters', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('X', 'X')).toThrow(/#51236.*different/);
  });

  test('Error - identical multi-character delimiters', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('{{', '{{')).toThrow(/#51236.*different/);
  });

  test('Error - empty string left', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('', '}')).toThrow(/#51235.*non-empty/);
  });

  test('Error - empty string right', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('{', '')).toThrow(/#51235.*non-empty/);
  });

  test('Error - whitespace in left delimiter', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('{ ', '}')).toThrow(/#51235.*whitespace/);
  });

  test('Error - whitespace in right delimiter', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters('{', '\t}')).toThrow(/#51235.*whitespace/);
  });

  test('Error - non-string type', () => {
    const s = new Sluz();
    expect(() => s.set_delimiters(1, 2)).toThrow(/#51234.*strings/);
  });

  test.each([
    ['a', 'b'], ['1', '}'], ['_', '}'], ['ab', '}'],
    ['*', '}'], ['{', '*'], ['/', '}'], ['{', '/'],
    ['|', '}'], ['{', ':'], ["'", '}'], ['{', '"'],
    ['\\', '}'], ['(', ')'], ['$', '}'], ['{', '$'],
  ])('Error - rejects reserved or word delimiter %s %s', (l, r) => {
    const s = new Sluz();
    expect(() => s.set_delimiters(l, r)).toThrow(/#51235/);
  });

  test('Error - rejection leaves default delimiters active', () => {
    const s = new Sluz();
    s.assign('first', 'Scott');
    expect(() => s.set_delimiters('a', 'b')).toThrow(/#51235/);
    expect(s.parse('{$first}')).toBe('Scott');
  });

  test('set_delimiters returns $this for chaining', () => {
    const s = new Sluz();
    s.assign('first', 'Scott');
    expect(s.set_delimiters('[', ']')).toBe(s);
    expect(s.set_delimiters('{', '}').parse('{$first}')).toBe('Scott');
  });
});

describe('performance cache behavior', () => {
  test('reparse reflects reassigned values', () => {
    const s = new Sluz();
    s.assign('value', 'one');
    expect(s.parse('{$value}')).toBe('one');
    s.assign('value', 'two');
    expect(s.parse('{$value}')).toBe('two');
  });

  test('delimiter changes invalidate cached blocks', () => {
    const s = new Sluz();
    s.assign('value', 'scott');
    expect(s.parse('[{$value|upper}]')).toBe('[SCOTT]');
    s.set_delimiters('[', ']');
    expect(s.parse('[{$value|upper}]')).toBe('[{$value|upper}]');
  });

  test('expression plans invalidate when modifiers change', () => {
    const s = new Sluz();
    s.assign('n', 2);
    s.registerModifier('scale', v => Number(v) * 2);
    expect(String(s.parse('{scale($n)}'))).toBe('4');
    s.registerModifier('scale', v => Number(v) * 3);
    expect(String(s.parse('{scale($n)}'))).toBe('6');
  });

  test('expression plans execute cached functions each time', () => {
    const s = new Sluz();
    let calls = 0;
    s.registerModifier('tick', () => ++calls);
    expect(String(s.parse('{tick()}'))).toBe('1');
    expect(String(s.parse('{tick()}'))).toBe('2');
  });

  test('unselected malformed branches remain lazy', () => {
    const s = new Sluz();
    s.assign('flag', 0);
    expect(s.parse('{if $flag}{unknown}{/if}')).toBe('');
    s.assign('flag', 1);
    expect(() => s.parse('{if $flag}{unknown}{/if}')).toThrow(/73467/);
  });

  test('dotted paths preserve direct-key precedence and live values', () => {
    const s = new Sluz();
    s.assign('a.b', 'direct');
    s.assign('a', { b: 'nested' });
    expect(s.parse('{$a.b}')).toBe('direct');

    const data = { value: { count: 1 } };
    s.assign('data', data);
    expect(s.parse('{$data.value.count}')).toBe('1');
    data.value.count = 2;
    expect(s.parse('{$data.value.count}')).toBe('2');
  });
});

