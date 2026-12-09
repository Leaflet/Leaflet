import {Circle, EPSG3857, EPSG4326, LatLng, LeafletMap, Point, SimpleCRS, Transformation} from 'leaflet';
import {createContainer, removeMapContainer} from '../../SpecHelper.js';

describe('Circle', () => {
	let map, container, circle;

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container);
		map.setView([0, 0], 4);
		circle = new Circle([50, 30], {radius: 200}).addTo(map);
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	describe('#init', () => {
		it('uses default radius if not given', () => {
			const circle = new Circle([0, 0]);
			expect(circle.getRadius()).to.eql(10);
		});

		it('throws when the radius is passed as the second argument', () => {
			expect(() => new Circle([0, 0], 200)).to.throw('the radius is an option');
		});

		it('converts a numeric string radius and throws on a non-numeric one', () => {
			expect(new Circle([0, 0], {radius: '200'}).getRadius()).to.equal(200);
			expect(() => new Circle([0, 0], {radius: NaN})).to.throw('Invalid radius');
			expect(() => new Circle([0, 0], {radius: '200m'})).to.throw('Invalid radius');
		});
	});

	describe('#getBounds', () => {
		it('returns bounds', () => {
			const bounds = circle.getBounds();

			expect(bounds.getSouthWest()).nearLatLng([49.99820, 29.99720]);
			expect(bounds.getNorthEast()).nearLatLng([50.00179, 30.00279]);
		});

		it('returns bounds in a moveend listener after a zoom without animation', () => {
			let bounds;
			map.on('moveend', () => { bounds = circle.getBounds(); });
			map.setZoom(10, {animate: false});

			expect(bounds.getSouthWest()).nearLatLng([49.99820, 29.99720]);
			expect(bounds.getNorthEast()).nearLatLng([50.00179, 30.00279]);
		});

		it('returns bounds when not added to a map', () => {
			const bounds = new Circle([50, 30], {radius: 200}).getBounds();

			expect(bounds.getSouthWest()).nearLatLng([49.99820, 29.99720]);
			expect(bounds.getNorthEast()).nearLatLng([50.00179, 30.00279]);
		});
	});

	describe('CRS Simple', () => {
		it('renders circles with the same radius equally at different positions', () => {
			map.remove();
			map = new LeafletMap(container, {crs: SimpleCRS}).setView([0, 0], 0);

			const centered = new Circle([0, 0], {radius: 3.5}).addTo(map);
			const offset = new Circle([0, -71.99], {radius: 3.5}).addTo(map);

			expect(centered.getElement().getBBox().width).to.equal(8);
			expect(offset.getElement().getBBox().width).to.equal(8);
		});

		it('respects a CRS that overrides the projection into pixels', () => {
			class ScaledCRS extends SimpleCRS {
				static latLngToPoint(latlng, zoom) {
					return super.latLngToPoint(latlng, zoom).multiplyBy(2);
				}

				static pointToLatLng(point, zoom) {
					return super.pointToLatLng(point.divideBy(2), zoom);
				}
			}

			map.remove();
			map = new LeafletMap(container, {crs: ScaledCRS}).setView([0, 0], 0);

			const circle = new Circle([0, 0], {radius: 4}).addTo(map);
			expect(circle.getElement().getBBox().width).to.equal(16);
		});

		it('returns a positive radius if the x axis of SimpleCRS is inverted', () => {
			map.remove();

			class crs extends SimpleCRS {
				static transformation = new Transformation(-1, 0, -1, 0);
			}
			map = new LeafletMap(container, {
				crs
			});
			map.setView([0, 0], 4);

			const circle = new Circle([0, 0], {radius: 200}).addTo(map);

			expect(circle._radius).to.eql(200);
			expect(circle._pxRadius).to.eql(3200);
		});

		it('stays round when moved from a map with an Earth CRS', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2, {crs: SimpleCRS}).setView([0, 0], 0);

			try {
				circle.remove();
				circle.setLatLng([0, 0]).setRadius(10).addTo(map2);

				const bounds = circle.getBounds();
				expect(bounds.getSouthWest()).nearLatLng([-10, -10]);
				expect(bounds.getNorthEast()).nearLatLng([10, 10]);
			} finally {
				removeMapContainer(map2, container2);
			}
		});
	});

	describe('with a CRS that rotates the axes', () => {
		it('keeps the radius of the unrotated CRS (#5246)', () => {
			const a = Math.PI / 6, cos = Math.cos(a), sin = Math.sin(a);
			class RotatedCRS extends EPSG4326 {
				static projection = {
					project: ll => new Point(cos * ll.lng - sin * ll.lat, sin * ll.lng + cos * ll.lat),
					unproject: p => new LatLng(cos * p.y - sin * p.x, cos * p.x + sin * p.y)
				};
			}

			map.remove();
			map = new LeafletMap(container, {crs: EPSG4326}).setView([0, 0], 4);
			const plain = new Circle([0, 0], {radius: 100000}).addTo(map);

			map.remove();
			map = new LeafletMap(container, {crs: RotatedCRS}).setView([0, 0], 4);
			const rotated = new Circle([0, 0], {radius: 100000}).addTo(map);

			expect(rotated._pxRadius).to.be.closeTo(plain._pxRadius, 1e-6);
			expect(rotated._pxRadiusY).to.be.closeTo(plain._pxRadiusY, 1e-6);
		});
	});

	describe('with a CRS that sets its own radius', () => {
		it('measures the radius with that CRS', () => {
			class MoonCRS extends EPSG3857 {
				static R = 1737400;
			}

			for (const crs of [EPSG3857, MoonCRS]) {
				map.remove();
				map = new LeafletMap(container, {crs}).setView([0, 0], 4);
				const circle = new Circle([0, 0], {radius: 100000}).addTo(map),
				edge = map.layerPointToLatLng(circle._point.add([circle._pxRadius, 0]));

				expect(map.distance([0, 0], edge), crs.R).to.be.closeTo(100000, 1);
			}
		});
	});

	describe('drawn as an ellipse', () => {
		it('is only hit within the ellipse', () => {
			map.remove();
			map = new LeafletMap(container, {crs: EPSG4326, preferCanvas: true}).setView([60, 0], 4);
			const circle = new Circle([60, 0], {radius: 100000, weight: 0}).addTo(map),
			{_point: c, _pxRadius: rx, _pxRadiusY: ry} = circle;

			expect(rx).to.be.above(ry * 1.5);
			expect(circle._containsPoint(c.add([rx - 1, 0]))).to.be.true;
			expect(circle._containsPoint(c.add([0, ry - 1]))).to.be.true;
			expect(circle._containsPoint(c.add([0, ry + 2]))).to.be.false;
			expect(circle._containsPoint(c.subtract([0, ry + 2]))).to.be.false;
		});
	});

	describe('with a small radius', () => {
		// Web Mercator is conformal, so a small circle away from the projection limits stays round on the screen.
		// Radii below about a metre used to come out as ellipses, because acos() lost precision there.
		const places = [[0, 0], [0.000001, 0.000001], [0.00001, 0.00003], [45.123, 7.456], [-60.5, 170.25]];

		it('stays round for radii from a millimetre to 100 metres', () => {
			for (const radius of [0.001, 0.01, 0.1, 1, 10, 100]) {
				for (const place of places) {
					map.setView(place, 22);

					const small = new Circle(place, {radius}).addTo(map);

					expect(small._pxRadius / small._pxRadiusY, `radius ${radius} m at ${place}`).to.be.closeTo(1, 0.001);
				}
			}
		});
	});

	describe('#_radius', () => {

		beforeEach(() => {
			map.remove();
			map = new LeafletMap(container, {
				crs: SimpleCRS
			});
			map.setView([0, 0], 4);
		});

		describe('when a Circle is added to the map ', () => {
			describe('with a radius set as an option', () => {
				it('takes that radius', () => {
					const circle = new Circle([0, 0], {radius: 20}).addTo(map);

					expect(circle._radius).to.equal(20);
				});
			});

			describe('and radius is set before adding it', () => {
				it('takes that radius', () => {
					const circle = new Circle([0, 0], {radius: 20});
					circle.setRadius(15);
					circle.addTo(map);
					expect(circle._radius).to.equal(15);
					expect(circle._pxRadius).to.equal(240);
				});
			});

			describe('and radius is set after adding it', () => {
				it('takes that radius', () => {
					const circle = new Circle([0, 0], {radius: 20});
					circle.addTo(map);
					circle.setRadius(15);
					expect(circle._radius).to.equal(15);
					expect(circle._pxRadius).to.equal(240);
				});
			});

			describe('and setStyle is used to change the radius after adding', () => {
				it('takes the given radius', () => {
					const circle = new Circle([0, 0], {radius: 20});
					circle.addTo(map);
					circle.setStyle({radius: 15});
					expect(circle._radius).to.equal(15);
					expect(circle._pxRadius).to.equal(240);
				});
			});

			describe('and setStyle is used to change the radius before adding', () => {
				it('takes the given radius', () => {
					const circle = new Circle([0, 0], {radius: 20});
					circle.setStyle({radius: 15});
					circle.addTo(map);
					expect(circle._radius).to.equal(15);
					expect(circle._pxRadius).to.equal(240);
				});
			});
		});
	});
});

describe('Circle#setStyle', () => {
	it('updates radius when style includes radius', () => {
		const circle = new Circle([0, 0], {radius: 10});

		circle.setStyle({radius: 20});
		expect(circle.getRadius()).to.equal(20);
	});

	it('does not change radius if radius not provided', () => {
		const circle = new Circle([0, 0], {radius: 10});

		circle.setStyle({color: 'red'});
		expect(circle.options.color).to.equal('red');
		expect(circle.getRadius()).to.equal(10);
	});
});
