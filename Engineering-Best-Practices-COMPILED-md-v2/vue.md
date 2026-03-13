# Vue

The purpose of this document is to help guide you through working with a project using the JavaScript framework, Vue. Outside of the [official Vue Documentation](https://vuejs.org/), you will  find here personalized recommendations for using the framework based on the types of projects we typically see at 10up. We have broken these recommendations out into common elements we tend to interact with often in client work. If something you’re looking for isn’t represented you can either submit a pull request to this repository or refer to the [official Vue Documentation](https://vuejs.org/).

For Vue-specific coding style and pattern recommendations please see the official [Vue style guide](https://vuejs.org/v2/style-guide/).

## Figuring Out If Vue Is Right For Your Project

Using the right tool for the job is critical in navigating a successful project. Vue won’t always be the right tool to reach for, but there are some instances where you may want to use this framework over a collection of plugins, custom JavaScript, or another framework.

Some questions you may want to ask yourself:
* Will this project contain a lot of components that need to interact with an API?
* Are you replicating a lot of features already present in Vue, like client-side templating, state management, communication between components?
* Will adding Vue save time and performance versus creating a custom solution?
* Are you creating an application-like feature nested inside the context of a larger build?
* Do you need to easily integrate a modern application within an older code base?
* Do your client-side templates need to be easily accessible to a back end technology (like PHP in a WordPress template)?

If you find yourself answering, “Yes,” to those questions, Vue may be a great fit for your project or component! If not, a more traditional build may be the best.

While we tend to build large-scale applications with [React](/react) at 10up, Vue is a great tool for building small to medium sized features. 

## Implementing Vue on a Project

There are several ways to include Vue.js in your project. We will take a look at the different methods and explain when to use them.

### Script Element
The standard way to include Vue in your application is by using a `
