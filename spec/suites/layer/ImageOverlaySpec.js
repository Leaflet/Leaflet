import {LatLngBounds, LeafletMap, ImageOverlay, SimpleCRS, Transformation} from 'leaflet';
import sinon from 'sinon';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

describe('ImageOverlay', () => {
	let container, map;
	const imageBounds = [[40.712216, -74.22655], [40.773941, -74.12544]];

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container);
		map.setView([55.8, 37.6], 6);	// view needs to be set so when layer is added it is initialized
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	describe('#setStyle', () => {
		it('sets opacity', () => {
			const overlay = new ImageOverlay().setStyle({opacity: 0.5});
			expect(overlay.options.opacity).to.equal(0.5);
		});

		it('sets an opacity of 0', () => {
			const overlay = new ImageOverlay('', imageBounds).addTo(map).setStyle({opacity: 0});
			expect(overlay.options.opacity).to.equal(0);
			expect(overlay.getElement().style.opacity).to.equal('0');
		});

		it('keeps the opacity if the style does not set it', () => {
			const overlay = new ImageOverlay('', imageBounds, {opacity: 0.5}).setStyle({color: 'red'});
			expect(overlay.options.opacity).to.equal(0.5);
		});
	});

	describe('#setBounds', () => {
		it('sets bounds', () => {
			const bounds = new LatLngBounds(
				[14, 12],
				[30, 40]
			);
			const overlay = new ImageOverlay().setBounds(bounds);
			expect(overlay._bounds).to.equal(bounds);
		});
	});

	describe('_image', () => {
		let overlay;

		// Url for testing errors
		const errorUrl = 'data:image/false;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAALEwAACxMBAJqcGAAAAT1JREFUOI2dk79qwlAUxr9zcKmxbyAWh0IIDqJrcchkX6ODrn2TDAWRPEkyKKVzBxHJkKFoySP0mlLhnA5NbIgmpf6my73n+853/xFKRLY9UJEpAy6Am2x6q8xLYZ73omhVrKd88DocNpvGPBHwUDYtIiL+9X7/2EmS9GiQiUMC7urER1RfLGPGnSRJGQCyzidiy/Nged6pAdHoo9XyAIAj2x78FfscBEw3jtNnFZn+V5zDIhPOTvsiFHAZv1d1SYIuXyrOaQDYArg9t3gIw1qxML81lHlJFQZfQVBrwKoLFuZ5VUHlO8ggVZ97UbQSEf9cwSEMq7ehOrPjeE0A8N5uXxnLCkA0qs2cIcBzM03vu7vdJwNAJ0lSy5hxVZJy51wMFH5jzsZx+iwyUcBlkS7wc9qsuiBV347jdbH+G/fth7AzHdiJAAAAAElFTkSuQmCC';
		const blankUrl = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

		// Create overlay for each test
		beforeEach(() => {
			overlay = new ImageOverlay(blankUrl, imageBounds, {
				errorOverlayUrl: errorUrl,
				className: 'my-custom-image-class'
			});
			map.addLayer(overlay);
		});

		function raiseImageEvent(event) {
			overlay._image.dispatchEvent(new Event(event));
		}

		describe('when loaded', () => {
			it('should raise the load event', () => {
				const loadRaised = sinon.spy();
				overlay.once('load', loadRaised);
				raiseImageEvent('load');
				expect(loadRaised.called).to.be.true;
			});
		});

		describe('when load fails', () => {
			it('should raise the error event', () => {
				const errorRaised  = sinon.spy();
				overlay.once('error', errorRaised);
				raiseImageEvent('error');
				expect(errorRaised.called).to.be.true;
			});

			it('should change the image to errorOverlayUrl', () => {
				raiseImageEvent('error');
				expect(overlay._url).to.equal(errorUrl);
				expect(overlay._image.src).to.equal(errorUrl);
			});
		});

		describe('className', () => {
			it('should set image\'s class', () => {
				expect(overlay._image.classList.contains('my-custom-image-class')).to.be.true;
			});
		});
	});

	describe('clipping', () => {
		const bigBounds = [[40, 20], [70, 60]];

		function expectAt(el, point) {
			const rect = el.getBoundingClientRect(), mapRect = container.getBoundingClientRect();
			expect(rect.left - mapRect.left).to.be.closeTo(point.x, 1);
			expect(rect.top - mapRect.top).to.be.closeTo(point.y, 1);
		}

		it('clips an overlay larger than the view to the view with padding', () => {
			const overlay = new ImageOverlay('', bigBounds).addTo(map),
			size = map.getSize(),
			nw = map.latLngToContainerPoint([70, 20]),
			se = map.latLngToContainerPoint([40, 60]);

			expect(overlay._clip.offsetWidth).to.be.closeTo(size.x * 2, 1);
			expect(overlay._clip.offsetHeight).to.be.closeTo(size.y * 2, 1);
			expectAt(overlay._clip, size.multiplyBy(-0.5));

			expect(overlay.getElement().offsetWidth).to.be.closeTo(se.x - nw.x, 1);
			expectAt(overlay.getElement(), nw);
		});

		it('keeps the overlay visible and aligned when the CRS has a downward y axis (#4886)', () => {
			class TopDownCRS extends SimpleCRS {
				static transformation = new Transformation(1, 0, 1, 0);
			}
			map.remove();
			map = new LeafletMap(container, {crs: TopDownCRS}).setView([0, 0], 2);
			const overlay = new ImageOverlay('', [[-10, -20], [10, 20]]).addTo(map);

			expect(overlay._clip.offsetHeight).to.equal(80);
			expect(overlay.getElement().offsetHeight).to.equal(80);
			expectAt(overlay.getElement(), map.latLngToContainerPoint([-10, -20]));

			map.fire('zoomanim', {center: map.getCenter(), zoom: 3});
			expectAt(overlay.getElement(), map.getSize().divideBy(2).subtract([160, 80]));
		});

		it('moves the clip with the view', () => {
			const overlay = new ImageOverlay('', bigBounds).addTo(map);
			map.panBy([100, 50], {animate: false});

			expectAt(overlay._clip, map.getSize().multiplyBy(-0.5));
			expectAt(overlay.getElement(), map.latLngToContainerPoint([70, 20]));
		});

		it('respects the padding option', () => {
			const overlay = new ImageOverlay('', bigBounds, {padding: 0.1}).addTo(map),
			size = map.getSize();

			expect(overlay._clip.offsetWidth).to.be.closeTo(size.x * 1.2, 1);
			expectAt(overlay._clip, size.multiplyBy(-0.1));
		});

		it('hides an overlay outside the view', () => {
			const overlay = new ImageOverlay('', [[-10, -10], [-5, -5]]).addTo(map);
			expect(overlay._clip.offsetWidth * overlay._clip.offsetHeight).to.equal(0);
		});

		it('does not throw when added after fitting the map to a single point', () => {
			map.remove();
			map = new LeafletMap(container);
			map.fitBounds([[10, 9], [10, 9]]);
			expect(map.getZoom()).to.equal(Infinity);

			const overlay = new ImageOverlay('', [[9.999, 8.999], [10.001, 9.001]]).addTo(map);
			map.setZoom(16);

			const nw = map.latLngToContainerPoint([10.001, 8.999]),
			se = map.latLngToContainerPoint([9.999, 9.001]);
			expect(overlay.getElement().offsetWidth).to.be.closeTo(se.x - nw.x, 1);
			expectAt(overlay.getElement(), nw);
		});
	});

	describe('#setZIndex', () => {
		it('sets the z-index of the image', () => {
			const overlay = new ImageOverlay();
			overlay.setZIndex(10);
			expect(overlay.options.zIndex).to.equal(10);
		});

		it('should update the z-index of the image if it has already been added to the map', () => {
			const overlay = new ImageOverlay('', imageBounds);
			overlay.addTo(map);
			expect(overlay._clip.style.zIndex).to.eql('1');

			overlay.setZIndex('10');
			expect(overlay._clip.style.zIndex).to.eql('10');
		});

		it('should set the z-index of the image when it is added to the map', () => {
			const overlay = new ImageOverlay('', imageBounds);
			overlay.setZIndex('10');
			overlay.addTo(map);
			expect(overlay._clip.style.zIndex).to.eql('10');
		});

		it('should use the z-index specified in options', () => {
			const overlay = new ImageOverlay('', imageBounds, {zIndex: 20});
			overlay.addTo(map);
			expect(overlay._clip.style.zIndex).to.eql('20');
		});

		it('should use a z-index of 0 specified in options', () => {
			const overlay = new ImageOverlay('', imageBounds, {zIndex: 0});
			overlay.addTo(map);
			expect(overlay._clip.style.zIndex).to.eql('0');
		});

		it('should be fluent', () => {
			const overlay = new ImageOverlay();
			expect(overlay.setZIndex()).to.equal(overlay);
		});
	});

	describe('#getCenter', () => {
		it('should return the correct center', () => {
			const overlay = new ImageOverlay('', imageBounds).addTo(map);
			expect(overlay.getCenter()).to.be.nearLatLng([40.743078, -74.175995]);
		});
		it('should open popup at the center', () => {
			const overlay = new ImageOverlay('', imageBounds).addTo(map);
			overlay.bindPopup('Center').openPopup();
			expect(overlay.getPopup().getLatLng()).to.be.nearLatLng([40.743078, -74.175995]);
		});
	});

	describe('popup', () => {
		it('moves an open popup to the clicked point instead of closing it', () => {
			const overlay = new ImageOverlay('', imageBounds, {interactive: true}).addTo(map).bindPopup('Hi');

			overlay.fire('click', {latlng: [40.72, -74.2]});
			expect(overlay.isPopupOpen()).to.be.true;

			overlay.fire('click', {latlng: [40.76, -74.13]});
			expect(overlay.isPopupOpen()).to.be.true;
			expect(overlay.getPopup().getLatLng()).to.be.nearLatLng([40.76, -74.13]);
		});
	});

	describe('crossOrigin option', () => {
		let overlay;
		const blankUrl = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

		// https://html.spec.whatwg.org/multipage/urls-and-fetching.html#cors-settings-attributes
		testCrossOriginValue(undefined, null); // Falsy value (other than empty string '') => no attribute set.
		testCrossOriginValue(true, '');
		testCrossOriginValue('', '');
		testCrossOriginValue('anonymous', 'anonymous');
		testCrossOriginValue('use-credentials', 'use-credentials');

		function testCrossOriginValue(crossOrigin, expectedValue) {
			it(`uses crossOrigin option value ${crossOrigin}`, () => {
				overlay = new ImageOverlay(blankUrl, imageBounds, {
					crossOrigin
				});
				map.addLayer(overlay);

				expect(overlay._image.getAttribute('crossorigin')).to.equal(expectedValue);
			});
		}
	});
});
