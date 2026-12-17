import {LatLng} from 'leaflet';

describe('LatLng', () => {
	describe('constructor', () => {
		it('sets lat and lng', () => {
			const a = new LatLng(25, 74);
			expect(a.lat).to.eql(25);
			expect(a.lng).to.eql(74);

			const b = new LatLng(-25, -74);
			expect(b.lat).to.eql(-25);
			expect(b.lng).to.eql(-74);
		});

		it('throws an error if invalid lat or lng', () => {
			expect(() => {
				new LatLng(NaN, NaN);
			}).to.throw();
		});

		it('does not set altitude if undefined', () => {
			const a = new LatLng(25, 74);
			expect(typeof a.alt).to.eql('undefined');
		});

		it('sets altitude', () => {
			const a = new LatLng(25, 74, 50);
			expect(a.alt).to.eql(50);

			const b = new LatLng(-25, -74, -50);
			expect(b.alt).to.eql(-50);
		});

		it('converts numeric strings to numbers', () => {
			expect(new LatLng('50.5', '30')).to.eql(new LatLng(50.5, 30));
			expect(new LatLng(['50.5', '30', '100'])).to.eql(new LatLng(50.5, 30, 100));
			expect(new LatLng({lat: '50.5', lng: '30'})).to.eql(new LatLng(50.5, 30));
		});

		it('throws on coordinates that are not numbers', () => {
			expect(() => new LatLng('foo', 30)).to.throw();
			expect(() => new LatLng(50, '')).to.throw();
			expect(() => new LatLng(null, 30)).to.throw();
			expect(() => new LatLng(true, 30)).to.throw();
			expect(() => new LatLng(['foo', 'bar'])).to.throw();
			expect(() => new LatLng([undefined, 30])).to.throw();
			expect(() => new LatLng([50, NaN])).to.throw();
			expect(() => new LatLng([50, null])).to.throw();
			expect(() => new LatLng([[50], 30])).to.throw();
			expect(() => new LatLng([50, 30, 0, 0])).to.throw();
			expect(() => new LatLng({lat: 50})).to.throw();
			expect(() => new LatLng({lat: undefined, lng: 30})).to.throw();
			expect(() => new LatLng({lat: 50, lng: NaN})).to.throw();
		});

		it('accepts infinite coordinates', () => {
			expect(new LatLng(10, -Infinity).lng).to.eql(-Infinity);
		});

		it('throws on an altitude that is not a number', () => {
			expect(() => new LatLng(50, 30, 'foo')).to.throw('Invalid LatLng altitude');
			expect(() => new LatLng([50, 30, NaN])).to.throw('Invalid LatLng altitude');
			expect(() => new LatLng({lat: 50, lng: 30, alt: ''})).to.throw('Invalid LatLng altitude');
		});

		it('ignores a null altitude', () => {
			expect(new LatLng(50, 30, null)).to.eql(new LatLng(50, 30));
		});
	});

	describe('validate', () => {
		it('returns true for valid inputs', () => {
			expect(LatLng.validate(50, 30)).to.eql(true);
			expect(LatLng.validate([50, 30])).to.eql(true);
			expect(LatLng.validate({lat: 50, lng: 30})).to.eql(true);
			expect(LatLng.validate(new LatLng(50, 30))).to.eql(true);
			expect(LatLng.validate(['50', '30'])).to.eql(true);
			expect(LatLng.validate(10, Infinity)).to.eql(true);
		});

		it('returns false for invalid inputs without throwing', () => {
			expect(LatLng.validate(undefined)).to.eql(false);
			expect(LatLng.validate(null)).to.eql(false);
			expect(LatLng.validate('foo')).to.eql(false);
			expect(LatLng.validate([50])).to.eql(false);
			expect(LatLng.validate('foo', 30)).to.eql(false);
			expect(LatLng.validate([50, NaN])).to.eql(false);
			expect(LatLng.validate({lat: 50})).to.eql(false);
			expect(LatLng.validate(50, 30, 'foo')).to.eql(false);
		});
	});

	describe('#equals', () => {
		it('returns true if compared objects are equal within a certain margin', () => {
			const a = new LatLng(10, 20);
			const b = new LatLng(10 + 1.0E-10, 20 - 1.0E-10);
			expect(a.equals(b)).to.eql(true);
		});

		it('returns false if compared objects are not equal within a certain margin', () => {
			const a = new LatLng(10, 20);
			const b = new LatLng(10, 23.3);
			expect(a.equals(b)).to.eql(false);
		});

		it('returns false if compared objects differ by more than the default margin', () => {
			const a = new LatLng(10, 20);
			const b = new LatLng(10, 20 + 1.0E-6);
			expect(a.equals(b)).to.eql(false);
		});

		it('returns false if passed non-valid object', () => {
			const a = new LatLng(10, 20);
			expect(a.equals(null)).to.eql(false);
		});
	});

	describe('#toString', () => {
		it('formats a string', () => {
			const a = new LatLng(10.333333333, 20.2222222);
			expect(a.toString(3)).to.eql('LatLng(10.333, 20.222)');
			expect(a.toString()).to.eql('LatLng(10.333333, 20.222222)');
		});
	});

	describe('#distanceTo', () => {
		it('calculates distance in meters', () => {
			const a = new LatLng(50.5, 30.5);
			const b = new LatLng(50, 1);

			expect(Math.abs(Math.round(a.distanceTo(b) / 1000) - 2084) < 5).to.eql(true);
		});
		it('does not return NaN if input points are equal', () => {
			const a = new LatLng(50.5, 30.5);
			const b = new LatLng(50.5, 30.5);

			expect(a.distanceTo(b)).to.eql(0);
		});
		it('does not return NaN for antipodal points', () => {
			// Rounding can push the haversine term slightly above 1 for some of these pairs.
			const halfCircumference = Math.PI * 6371000;

			for (let lat = -89; lat <= 89; lat++) {
				for (let lng = -180; lng < 0; lng += 15) {
					const distance = new LatLng(lat, lng).distanceTo(new LatLng(-lat, lng + 180));
					expect(distance, `${lat}, ${lng}`).to.be.closeTo(halfCircumference, 1);
				}
			}
		});
	});

	describe('LatLng creation', () => {
		it('returns LatLng instance as is', () => {
			const a = new LatLng(50, 30);

			expect(new LatLng(a)).to.eql(a);
		});

		it('accepts an array of coordinates', () => {
			expect(() => new LatLng([])).to.throw();
			expect(() => new LatLng([50])).to.throw();
			expect(new LatLng([50, 30])).to.eql(new LatLng(50, 30));
			expect(new LatLng([50, 30, 100])).to.eql(new LatLng(50, 30, 100));
		});

		it('throws on null or undefined', () => {
			expect(() => new LatLng(undefined)).to.throw();
			expect(() => new LatLng(null)).to.throw();
		});

		it('creates a LatLng object from two coordinates', () => {
			const latlng = new LatLng(50, 30);
			expect(latlng.lat).to.equal(50);
			expect(latlng.lng).to.equal(30);
			expect(latlng.alt).to.be.undefined;
		});

		it('accepts an object with lat/lng', () => {
			expect(new LatLng({lat: 50, lng: 30})).to.eql(new LatLng(50, 30));
		});

		it('accepts an object with lat/lon', () => {
			expect(new LatLng({lat: 50, lon: 30})).to.eql(new LatLng(50, 30));
		});

		it('throws if lng not specified', () => {
			expect(() => new LatLng(50)).to.throw();
		});

		it('accepts altitude as third parameter', () => {
			expect(new LatLng(50, 30, 100).alt).to.equal(100);
		});

		it('accepts an object with alt', () => {
			expect(new LatLng({lat: 50, lng: 30, alt: 100})).to.eql(new LatLng(50, 30, 100));
			expect(new LatLng({lat: 50, lon: 30, alt: 100})).to.eql(new LatLng(50, 30, 100));
		});
	});

	describe('#toBounds', () => {
		it('stops latitude at the north pole and spans every longitude', () => {
			const bounds = new LatLng(89.9, 0).toBounds(100000);
			const latAccuracy = 180 * 100000 / 40075017;

			expect(bounds.getNorth()).to.eql(90);
			expect(bounds.getSouth()).to.be.closeTo(89.9 - latAccuracy, 1e-10);
			expect(bounds.getWest()).to.eql(-180);
			expect(bounds.getEast()).to.eql(180);
		});

		it('stops latitude at the south pole and spans every longitude', () => {
			const bounds = new LatLng(-89.9, 10).toBounds(100000);
			const latAccuracy = 180 * 100000 / 40075017;

			expect(bounds.getSouth()).to.eql(-90);
			expect(bounds.getNorth()).to.be.closeTo(-89.9 + latAccuracy, 1e-10);
			expect(bounds.getWest()).to.eql(10 - 180);
			expect(bounds.getEast()).to.eql(10 + 180);
		});

		it('stays on the pole for a point at the pole', () => {
			const bounds = new LatLng(90, 0).toBounds(1000);
			const latAccuracy = 180 * 1000 / 40075017;

			expect(bounds.getNorth()).to.eql(90);
			expect(bounds.getSouth()).to.be.closeTo(90 - latAccuracy, 1e-10);
			expect(bounds.getEast() - bounds.getWest()).to.eql(360);
		});

		it('keeps a finite longitude span when the area does not reach the pole', () => {
			const bounds = new LatLng(89, 0).toBounds(1000);

			expect(bounds.getNorth()).to.be.below(90);
			expect(bounds.getSouth()).to.be.above(-90);
			expect(bounds.getEast() - bounds.getWest()).to.be.below(360);
		});

		it('keeps the usual offset away from the poles', () => {
			const bounds = new LatLng(50, 30).toBounds(1000);
			const latAccuracy = 180 * 1000 / 40075017;
			const lngAccuracy = latAccuracy / Math.cos((Math.PI / 180) * 50);

			expect(bounds.getSouth()).to.be.closeTo(50 - latAccuracy, 1e-10);
			expect(bounds.getNorth()).to.be.closeTo(50 + latAccuracy, 1e-10);
			expect(bounds.getWest()).to.be.closeTo(30 - lngAccuracy, 1e-10);
			expect(bounds.getEast()).to.be.closeTo(30 + lngAccuracy, 1e-10);
		});
	});

	describe('#clone', () => {
		it('should clone attributes', () => {
			const a = new LatLng(50.5, 30.5, 100);
			const b = a.clone();

			expect(b.lat).to.equal(50.5);
			expect(b.lng).to.equal(30.5);
			expect(b.alt).to.equal(100);
		});

		it('should create another reference', () => {
			const a = new LatLng(50.5, 30.5, 100);
			const b = a.clone();

			expect(a === b).to.be.false;
		});
		it('does not set alt as own property when original has no alt', () => {
			const a = new LatLng(50.5, 30.5);
			const b = a.clone();

			expect(Object.hasOwn(b, 'alt')).to.be.false;
		});

		it('clones a LatLng that would not pass validation', () => {
			const a = new LatLng(0, 0);
			a.lat = a.lng = NaN;
			const b = a.clone();

			expect(b).to.not.equal(a);
			expect(b.lat).to.be.NaN;
			expect(b.lng).to.be.NaN;
		});
	});
});
