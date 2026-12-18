import {Util} from 'leaflet';
import sinon from 'sinon';

describe('Util', () => {
	describe('#stamp', () => {
		it('sets a unique id on the given object and returns it', () => {
			const a = {},
			id = Util.stamp(a);

			expect(typeof id).to.eql('number');
			expect(Util.stamp(a)).to.eql(id);

			const b = {},
			id2 = Util.stamp(b);

			expect(id2).not.to.eql(id);
		});
	});

	describe('#falseFn', () => {
		it('returns false', () => {
			expect(Util.falseFn()).to.be.false;
		});
	});

	describe('#toNumber', () => {
		it('keeps numbers and converts numeric strings', () => {
			expect(Util.toNumber(5.5)).to.eql(5.5);
			expect(Util.toNumber(-Infinity)).to.eql(-Infinity);
			expect(Util.toNumber('5.5')).to.eql(5.5);
			expect(Util.toNumber(' 10 ')).to.eql(10);
		});

		it('returns NaN for anything else', () => {
			for (const value of ['', ' ', 'foo', null, undefined, true, false, [], [5], {}, NaN]) {
				expect(Util.toNumber(value)).to.be.NaN;
			}
		});
	});

	describe('#formatNum', () => {
		it('formats numbers with a given precision', () => {
			expect(Util.formatNum(13.12325555, 3)).to.eql(13.123);
			expect(Util.formatNum(13.12325555)).to.eql(13.123256);
			expect(Util.formatNum(13.12325555, 0)).to.eql(13);
			expect(Util.formatNum(13.12325555, false)).to.eql(13.12325555);
			expect(isNaN(Util.formatNum(-7.993322e-10))).to.eql(false);
		});
	});

	describe('#throttle', () => {
		it('defers a reentrant call from the leading invocation', () => {
			const clock = sinon.useFakeTimers();
			try {
				const calls = [];
				const fn = Util.throttle((value) => {
					calls.push(value);
					if (value === 1) { fn(2); }
				}, 20);
				fn(1);
				expect(calls).to.eql([1]);
				clock.tick(20);
				expect(calls).to.eql([1, 2]);
			} finally {
				clock.restore();
			}
		});

		it('preserves reentrant calls queued by a trailing invocation', () => {
			const clock = sinon.useFakeTimers();
			try {
				const calls = [];
				const fn = Util.throttle((value) => {
					calls.push(value);
					if (value === 2) { fn(3); }
				}, 20);
				fn(1);
				fn(2);
				clock.tick(20);
				expect(calls).to.eql([1, 2]);
				clock.tick(20);
				expect(calls).to.eql([1, 2, 3]);
				clock.tick(40);
				expect(calls).to.eql([1, 2, 3]);
			} finally {
				clock.restore();
			}
		});

		it('keeps the latest reentrant arguments and the supplied context', () => {
			const clock = sinon.useFakeTimers();
			try {
				const context = {};
				const calls = [];
				const fn = Util.throttle(function (value, suffix) {
					calls.push([this, value, suffix]);
					if (value === 1) {
						fn(2, 'discard');
						fn(3, 'latest');
					}
				}, 20, context);
				fn(1, 'first');
				expect(calls).to.eql([[context, 1, 'first']]);
				clock.tick(20);
				expect(calls).to.eql([[context, 1, 'first'], [context, 3, 'latest']]);
			} finally {
				clock.restore();
			}
		});
		it('limits execution to not more often than specified time interval', (done) => {
			const spy = sinon.spy();

			const fn = Util.throttle(spy, 20);

			fn();
			fn();
			fn();

			expect(spy.callCount).to.eql(1);

			setTimeout(() => {
				expect(spy.callCount).to.eql(2);
				done();
			}, 30);
		});
	});

	describe('#splitWords', () => {
		it('splits words into an array', () => {
			expect(Util.splitWords('foo bar baz')).to.eql(['foo', 'bar', 'baz']);
		});

		it('returns an empty array for empty or whitespace-only strings', () => {
			expect(Util.splitWords('')).to.eql([]);
			expect(Util.splitWords('   ')).to.eql([]);
		});
	});

	describe('#setOptions', () => {
		it('sets specified options on object', () => {
			const o = {};
			Util.setOptions(o, {foo: 'bar'});
			expect(o.options.foo).to.eql('bar');
		});

		it('returns options', () => {
			const o = {};
			const r = Util.setOptions(o, {foo: 'bar'});
			expect(r).to.equal(o.options);
		});

		it('accepts undefined', () => {
			const o = {};
			Util.setOptions(o, undefined);
			expect(o.options).to.eql({});
		});

		it('creates a distinct options object', () => {
			const opts = {},
			o = Object.create({options: opts});
			Util.setOptions(o, {});
			expect(o.options).not.to.equal(opts);
		});

		it('doesn\'t create a distinct options object if object already has own options', () => {
			const opts = {},
			o = {options: opts};
			Util.setOptions(o, {});
			expect(o.options).to.equal(opts);
		});

		it('inherits options prototypally', () => {
			const opts = {},
			o = Object.create({options: opts});
			Util.setOptions(o, {});
			opts.foo = 'bar';
			expect(o.options.foo).to.eql('bar');
		});
	});

	describe('#template', () => {
		it('evaluates templates with a given data object', () => {
			const tpl = 'Hello {foo} and {bar}!';

			const str = Util.template(tpl, {
				foo: 'Vlad',
				bar: 'Dave'
			});

			expect(str).to.eql('Hello Vlad and Dave!');
		});

		it('does not modify text without a token variable', () => {
			expect(Util.template('foo', {})).to.eql('foo');
		});

		it('supports templates with double quotes', () => {
			expect(Util.template('He said: "{foo}"!', {
				foo: 'Hello'
			})).to.eql('He said: "Hello"!');
		});

		it('throws when a template token is not given', () => {
			expect(() => Util.template('{foo} {bar}', {foo: 'bar'})).to.throw('No value provided for variable {bar}');
		});

		it('allows underscores, dashes and spaces in placeholders', () => {
			expect(Util.template('{nice_stuff}', {'nice_stuff': 'foo'})).to.eql('foo');
			expect(Util.template('{-y}', {'-y': 1})).to.eql('1');
			expect(Util.template('{Day Of Month}', {'Day Of Month': 30})).to.eql('30');
		});

		it('ignores spaces around a placeholder name', () => {
			expect(Util.template('{ x}/{y }/{ z }', {x: 1, y: 2, z: 3})).to.eql('1/2/3');
			expect(Util.template('{ Day Of Month }', {'Day Of Month': 30})).to.eql('30');
		});
	});
});
