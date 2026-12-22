module.exports = (config) => config.set({
    listenAddress: '127.0.0.1',
    hostname: '127.0.0.1',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],
    plugins: [
        require('karma-jasmine'),
        require('karma-chrome-launcher'),
        require('@angular-devkit/build-angular/plugins/karma'),
    ],
    reporters: ['progress'],
});
