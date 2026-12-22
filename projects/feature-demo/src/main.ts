import { bootstrapApplication } from '@angular/platform-browser';

import { enableStateFreezing } from '@angular-redux3/store';

import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

enableStateFreezing({ enabled: true });

bootstrapApplication(AppComponent, appConfig).catch(error => {
    console.error('Unable to start the feature demo.', error);
});
