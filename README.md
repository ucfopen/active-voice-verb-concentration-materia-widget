<h1>
    <img src="src/_icons/icon-60.png" width="36px"/>
    Active Voice Verb Concentration: A Materia Widget
</h1>

Active Voice Verb Concentration provides a set of cards for students to flip to reveal matches of phrases and the active voice verb expansion rule that correlates. Active Voice Verb Concentration is designed for use with [Materia](https://github.com/ucfopen/Materia), an open-source platform for interactive course content developed by the University of Central Florida.

![Active Voice Verb Concentration Player](src/_screen-shots/3.png)

### Basic Use

In a production evironment, Active Voice Verb Concentration is installed to your Materia instance and is accessed via the Widget Catalog. For development, Active Voice Verb Concentration is bundled with the [Materia Widget Development Kit](https://github.com/ucfopen/Materia-Widget-Dev-Kit), which allows for rapid development in a local context using express.js.

### Local Development

Active Voice Verb Concentration uses the Materia Widget Development Kit for location development. Check out [the docs for the MDK](https://ucfopen.github.io/Materia-Docs/develop/materia-widget-development-kit.html) to learn more about starting up the local express environment.

To test the player faster, open the local player with `?debug=1`, for example `http://localhost:8118/embed/demo?debug=1` (use `&debug=1` if the URL already has a query string). During a level, debug controls can show matching card numbers, restart the level, or complete it. Debug mode does not submit a score or end the Materia session. The controls are unavailable on non-local hosts.

### Installation to Materia

Widget installation options are covered in the [Installing Widgets](https://ucfopen.github.io/Materia-Docs/admin/installing-widgets.html) section of the Materia Docs.

For more information about the widget development process, be sure to visit the [widget developer guide](https://ucfopen.github.io/Materia-Docs/develop/widget-developer-guide.html) for Materia.
